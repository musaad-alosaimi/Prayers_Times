package expo.modules.prayerwidget

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Notification
import android.content.ContentValues
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.annotation.RequiresApi
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Plays the adhan recordings inside the app, and adds recordings from the phone as alert sounds. */
class AdhanModule : Module() {
  private var player: MediaPlayer? = null

  override fun definition() = ModuleDefinition {
    Name("Adhan")

    Function("play") { sound: String -> play(sound) }
    Function("stop") { stop() }
    Function("isPlaying") { isPlaying() }
    // Saving to the shared sound folder without asking for storage access needs Android 10.
    Function("canImport") { Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q }
    AsyncFunction("importSound") { source: String, fileName: String, mimeType: String ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) importSound(Uri.parse(source), fileName, mimeType) else null
    }
    Function("deleteSound") { uri: String -> deleteSound(Uri.parse(uri)) }
    Function("createChannel") { channelId: String, name: String, soundUri: String ->
      createChannel(channelId, name, Uri.parse(soundUri))
    }

    OnActivityEntersBackground { stop() }
    OnDestroy { stop() }
  }

  private val context: Context?
    get() = appContext.reactContext

  /** `sound` is the name of a bundled recording, or the content address of an imported one. */
  @Synchronized
  private fun play(sound: String): Boolean {
    stop()
    val context = context ?: return false
    val uri = if (sound.startsWith("content://")) {
      Uri.parse(sound)
    } else {
      // Bundled files are copied into the app by the expo-notifications plugin.
      val resource = context.resources.getIdentifier(sound, "raw", context.packageName)
      if (resource == 0) return false
      Uri.parse("android.resource://${context.packageName}/$resource")
    }
    val created = open(context, uri) ?: return false
    created.setOnCompletionListener { stop() }
    created.start()
    player = created
    return true
  }

  private fun open(context: Context, uri: Uri): MediaPlayer? {
    val attributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
      .build()
    return try {
      MediaPlayer.create(context, uri, null, attributes, AudioManager.AUDIO_SESSION_ID_GENERATE)
    } catch (error: Exception) {
      null
    }
  }

  @Synchronized
  private fun stop() {
    player?.release()
    player = null
  }

  @Synchronized
  private fun isPlaying(): Boolean = player?.isPlaying == true

  /**
   * Copies a recording into the phone's notification sounds, where the system can play it.
   * Returns its address, or null when it cannot be saved or played.
   */
  @RequiresApi(Build.VERSION_CODES.Q)
  private fun importSound(source: Uri, fileName: String, mimeType: String): String? {
    val context = context ?: return null
    val resolver = context.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.Audio.Media.DISPLAY_NAME, fileName)
      put(MediaStore.Audio.Media.MIME_TYPE, mimeType)
      put(MediaStore.Audio.Media.RELATIVE_PATH, "${Environment.DIRECTORY_NOTIFICATIONS}/PrayerTimes")
      put(MediaStore.Audio.Media.IS_NOTIFICATION, 1)
      put(MediaStore.Audio.Media.IS_PENDING, 1)
    }
    var target: Uri? = null
    return try {
      target = resolver.insert(MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values)
        ?: return null
      resolver.openInputStream(source)!!.use { input ->
        resolver.openOutputStream(target)!!.use { output -> input.copyTo(output) }
      }
      resolver.update(target, ContentValues().apply { put(MediaStore.Audio.Media.IS_PENDING, 0) }, null, null)
      val check = open(context, target) ?: throw IllegalStateException("Not a playable recording")
      check.release()
      target.toString()
    } catch (error: Exception) {
      target?.let { deleteSound(it) }
      null
    }
  }

  private fun deleteSound(uri: Uri): Boolean {
    stop()
    return try {
      (context?.contentResolver?.delete(uri, null, null) ?: 0) > 0
    } catch (error: SecurityException) {
      // The file belongs to an earlier installation of the app.
      false
    }
  }

  /** A notification channel that plays an imported recording. Its sound cannot change afterwards. */
  private fun createChannel(channelId: String, name: String, sound: Uri): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    val manager = context?.getSystemService(NotificationManager::class.java) ?: return false
    val channel = NotificationChannel(channelId, name, NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(
        sound,
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_NOTIFICATION)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 400, 200, 400)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    manager.createNotificationChannel(channel)
    return true
  }
}

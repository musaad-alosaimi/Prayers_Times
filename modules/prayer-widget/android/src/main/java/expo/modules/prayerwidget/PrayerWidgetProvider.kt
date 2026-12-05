package expo.modules.prayerwidget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import org.json.JSONException
import org.json.JSONObject

/**
 * Draws the next prayer, a live countdown and the day's five times from the data the app saved.
 * Redraws itself at each prayer, so it keeps working while the app is closed.
 */
class PrayerWidgetProvider : AppWidgetProvider() {
  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action in REDRAW_ACTIONS) redraw(context)
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    redraw(context)
  }

  override fun onDisabled(context: Context) {
    context.getSystemService(AlarmManager::class.java).cancel(redrawIntent(context))
  }

  companion object {
    private const val ACTION_REDRAW = "expo.modules.prayerwidget.REDRAW"
    private const val PREFERENCES = "prayer-widget"
    private const val KEY = "data"

    private val REDRAW_ACTIONS = setOf(
      ACTION_REDRAW,
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED,
    )

    private val CELLS = intArrayOf(R.id.cell0, R.id.cell1, R.id.cell2, R.id.cell3, R.id.cell4)
    private val NAMES = intArrayOf(R.id.name0, R.id.name1, R.id.name2, R.id.name3, R.id.name4)
    private val TIMES = intArrayOf(R.id.time0, R.id.time1, R.id.time2, R.id.time3, R.id.time4)

    fun save(context: Context, json: String) {
      context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).edit().putString(KEY, json).apply()
      redraw(context)
    }

    private fun redraw(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, PrayerWidgetProvider::class.java))
      if (ids.isEmpty()) return

      val saved = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).getString(KEY, null)
      val data = try {
        saved?.let { JSONObject(it) }
      } catch (error: JSONException) {
        null
      }
      val views = RemoteViews(
        context.packageName,
        if (data?.optBoolean("rtl") == true) R.layout.prayer_widget_rtl else R.layout.prayer_widget_ltr,
      )
      openAppOnTap(context, views)
      if (data != null) {
        val nextAt = fill(views, data, System.currentTimeMillis())
        if (nextAt != null) scheduleRedraw(context, nextAt + 1000)
      }
      manager.updateAppWidget(ids, views)
    }

    /** Returns the time of the prayer being counted down to, or null when the data has run out. */
    private fun fill(views: RemoteViews, data: JSONObject, now: Long): Long? {
      views.setTextViewText(R.id.place, data.optString("place"))
      val days = data.optJSONArray("days")
      for (d in 0 until (days?.length() ?: 0)) {
        val day = days!!.getJSONObject(d)
        val prayers = day.getJSONArray("prayers")
        for (p in 0 until prayers.length()) {
          val prayer = prayers.getJSONObject(p)
          val at = prayer.getLong("at")
          if (at <= now) continue

          views.setTextViewText(R.id.hijri, day.optString("hijri"))
          views.setTextViewText(R.id.next, "${prayer.getString("name")}  ${prayer.getString("time")}")
          views.setViewVisibility(R.id.countdown, View.VISIBLE)
          views.setChronometerCountDown(R.id.countdown, true)
          views.setChronometer(R.id.countdown, SystemClock.elapsedRealtime() + (at - now), null, true)
          views.setViewVisibility(R.id.times, View.VISIBLE)
          for (i in 0 until minOf(prayers.length(), CELLS.size)) {
            val cell = prayers.getJSONObject(i)
            views.setTextViewText(NAMES[i], cell.getString("name"))
            views.setTextViewText(TIMES[i], cell.getString("time"))
            views.setInt(CELLS[i], "setBackgroundResource", if (i == p) R.drawable.prayer_widget_highlight else 0)
          }
          return at
        }
      }
      views.setTextViewText(R.id.next, data.optString("stale"))
      return null
    }

    private fun openAppOnTap(context: Context, views: RemoteViews) {
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
      val tap = PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_IMMUTABLE)
      views.setOnClickPendingIntent(R.id.widget_root, tap)
    }

    private fun redrawIntent(context: Context): PendingIntent {
      val intent = Intent(context, PrayerWidgetProvider::class.java).setAction(ACTION_REDRAW)
      return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    /** Does not wake a sleeping phone: the widget only has to be right when it can be seen. */
    private fun scheduleRedraw(context: Context, at: Long) {
      val alarms = context.getSystemService(AlarmManager::class.java)
      val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
      if (exact) {
        alarms.setExact(AlarmManager.RTC, at, redrawIntent(context))
      } else {
        alarms.set(AlarmManager.RTC, at, redrawIntent(context))
      }
    }
  }
}

package com.ruvo.app

import android.app.DatePickerDialog
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.Locale

class RuvoDatePickerModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName() = "RuvoDatePicker"

  @ReactMethod
  fun pickDate(isoDate: String, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("E_ACTIVITY_UNAVAILABLE", "Activity is not available")
      return
    }

    val (year, month, day) = isoDate.split('-').map { it.toInt() }
    var settled = false
    fun settle(value: String?) {
      if (settled) return
      settled = true
      promise.resolve(value)
    }

    activity.runOnUiThread {
      DatePickerDialog(
        activity,
        { _, pickedYear, pickedMonth, pickedDay ->
          settle(String.format(Locale.US, "%04d-%02d-%02d", pickedYear, pickedMonth + 1, pickedDay))
        },
        year,
        month - 1,
        day
      ).apply {
        setOnCancelListener { settle(null) }
        setOnDismissListener { settle(null) }
        show()
      }
    }
  }
}

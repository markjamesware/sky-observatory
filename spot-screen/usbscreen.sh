#!/usr/bin/env bash
# Keeps an Echo Spot (LineageOS, USB debugging on) showing the satellite screen over its USB cable.
# No Wi-Fi: "adb reverse" lets the Spot's browser reach satcard on this machine. Runs for ever.
ADB=${ADB:-adb}
PORT=${PORT:-1984}
EVERY=${EVERY:-30}
APP=org.lineageos.jelly                          # the browser that comes with LineageOS

a() { timeout 20 "$ADB" -d "$@"; }               # -d: the one device on USB
ready() {
    [ "$(a get-state 2>/dev/null | tr -d '\r')" = device ] &&
        [ "$(a shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]
}
serving() { curl -fsS -m 5 -o /dev/null "http://127.0.0.1:$PORT/"; }
showing() { a shell dumpsys window 2>/dev/null | grep mCurrentFocus | grep -q "$APP"; }

open_page() {
    echo "opening the screen on the Spot"
    a shell "settings put global stay_on_while_plugged_in 7
             settings put system screen_brightness_mode 0
             settings put system screen_brightness 255
             settings put global heads_up_notifications_enabled 0
             settings put secure immersive_mode_confirmations confirmed
             cmd wifi set-wifi-enabled disabled
             input keyevent KEYCODE_WAKEUP
             wm dismiss-keyguard
             am force-stop $APP
             am start -a android.intent.action.VIEW -d http://localhost:$PORT/ $APP" >/dev/null || return 1
    sleep 8
    showing
}

connected=no
while true; do
    # A jammed adb answers nothing at all. Leaving lets systemd restart this and the adb server with it.
    timeout 20 "$ADB" devices >/dev/null 2>&1
    [ $? = 124 ] && { echo "adb is stuck; restarting"; exit 1; }
    if ready && serving; then
        # The link vanishes with any unplug or restart, even one too quick to have been noticed.
        a reverse --list 2>/dev/null | grep -q "tcp:$PORT" || connected=no
        if ! a reverse "tcp:$PORT" "tcp:$PORT" >/dev/null; then
            echo "could not link the Spot; trying again"; connected=no
        elif [ "$connected" = no ] || ! showing; then
            # A fresh connection or something else on screen: open again, and only count it if it worked.
            if open_page; then connected=yes; else connected=no; fi
        fi
        # A tap makes the page full screen; when it already is, the tap does nothing.
        [ "$connected" = yes ] && a shell 'input keyevent KEYCODE_WAKEUP; input tap 240 300'
    else
        [ "$connected" = yes ] && echo "lost the Spot or the screen program; waiting"
        connected=no
    fi
    sleep "$EVERY"
done

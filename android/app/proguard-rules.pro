# Keep the JavaScript bridge methods callable from the WebView.
-keepclassmembers class com.puttputt5000.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}

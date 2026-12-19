# NUSARTA Hardened Release R8 / ProGuard Rules (Play Store OWASP MASVS)
-dontwarn org.slf4j.**
-optimizationpasses 5
-allowaccessmodification
-repackageclasses 'o'
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Keep ONLY AndroidManifest entrypoint activities; obfuscate all internal helpers.
-keep public class com.nusarta.app.LaunchActivity { *; }
-keep public class com.nusarta.app.MainActivity { *; }

# Keep Flutter embedding and plugin registration hooks.
-keep class io.flutter.app.** { *; }
-keep class io.flutter.plugin.** { *; }
-keep class io.flutter.util.** { *; }
-keep class io.flutter.view.** { *; }
-keep class io.flutter.** { *; }
-keep class io.flutter.plugins.** { *; }

# Strip verbose/debug/info/warn Android logs from release binaries to prevent logcat data leaks.
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
}

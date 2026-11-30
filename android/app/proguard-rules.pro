# Invictus Link R8 / ProGuard rules
-keepattributes SourceFile,LineNumberTable

# Keep Android entry points, services, and WorkManager workers
-keep class com.invictus.link.MainActivity { *; }
-keep class com.invictus.link.LinkAgentWatchService { *; }
-keep class * extends androidx.work.CoroutineWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class * extends androidx.work.Worker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}

# ZXing QR scanner activities and embedded views
-keep class com.journeyapps.barcodescanner.** { *; }
-keep class com.google.zxing.** { *; }

# OkHttp & Tink compile-time/optional annotations
-dontwarn okhttp3.internal.platform.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
-dontwarn javax.annotation.**
-dontwarn com.google.errorprone.annotations.**

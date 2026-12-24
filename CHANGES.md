# تغییرات NullGram

مسیرهای Java و Kotlin نسبت به `com/exteragram/messenger/` هستن.

## سرور و ربات
- `api/network/ApiClient.kt`: آدرس `api.nullgram.workers.dev`
- `ExteraConfig.kt`: ربات `Null_GramBot` (9250695685)، بدون تنظیم از راه دور
- `utils/network/RemoteUtils.java`: کانال تنظیمات `TnVsbEdyYW0`، کلید `null_api_bot`
- `ai/network/backend/RestBackend.java`: هدرهای درخواست هوش مصنوعی
- `worker.js` (جدا از این زیپ): سرور و ربات روی Cloudflare

## ظاهر و لینک‌ها
- `preferences/MainPreferencesActivity.kt`: حذف Other، Translate و Source Code؛ کارت کامیونیتی با کانال‌های خودمون
- `preferences/utils/SettingsRegistry.java` و `utils/IntentsController.kt`: قطع اتصال صفحه‌ی Other
- `components/SupporterBottomSheet.java`: دونیت و پشتیبانی به `NullGramOwner`
- `preferences/components/HeaderSettingsCell.java`: حذف عدد داخل پرانتز
- `utils/AppUtils.java`: حذف عدد داخل پرانتز و خط `based on`
- `feed/ads/FeedAdController.java`: کانال تبلیغ `NullFeedAds` (آیدی 0)
- `badges/BadgesController.kt`: حذف کانال معتبر پیش‌فرض
- `src/full/.../plugins/catalog/PluginCatalogController.kt`: پوشه‌ی addlist خودمون
- `src/full/.../plugins/ui/PluginsActivity.kt`: `@Null_Plugins`

## بیلد
- `gradle.properties`: پکیج `com.nullgram.messenger`
- `TMessagesProj/google-services.json`: اسم پکیج
- `.github/workflows/build.yml`: بیلد universal، کش، تغییر اسم متن‌ها به NullGram

## آیکون
- `nullicons/`: آیکون Default و بتا؛ آیکون قبلی با اسم Classic

## دستی
- پاک کردن `preferences/OtherPreferencesActivity.kt` از ریپو

## پلاگین
- `plugins/nullgram_tester.plugin`: همگام‌سازی هر ۵ ثانیه (فقط برای تست)

## یادآوری
- اعتبار «Based on exteraGram» رو توی کانال بنویس و سورس رو در دسترس بذار.

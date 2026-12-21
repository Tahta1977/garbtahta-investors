# بوابة جمعية مستثمري غرب طهطا للتنمية المستدامة

البوابة تستخدم GitHub Pages للواجهة وFirebase Authentication وFirestore وFirebase Storage للحسابات والمحتوى وطلبات العضوية.

## إعداد Firebase المطلوب قبل التشغيل
1. في Firebase Console فعّل **Authentication → Email/Password** و**Authentication → Email link**.
2. أنشئ مستخدم الأدمن `yaser.abdelkhalek1977@gmail.com`، وأكّد البريد الإلكتروني، واستخدم كلمة مرور قوية.
3. أنشئ قاعدة Firestore الافتراضية، وفعّل Firebase Storage.
4. سجّل تطبيق الويب في **App Check** بمزوّد reCAPTCHA v3، واستخدم Site key الذي زوّده مالك المشروع. أضف `tahta1977.github.io` إلى النطاقات المسموح بها، ثم فعّل enforcement لـ Firestore وStorage.
5. أضف `tahta1977.github.io` إلى النطاقات المعتمدة في Firebase Authentication.
6. انشر قواعد `firestore.rules` و`storage.rules` والفهارس إلى مشروع `garbtahta` باستخدام Firebase CLI بعد تسجيل الدخول:

   ```sh
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```

فعّل enforcement لـ App Check على Firestore وStorage من Firebase Console قبل استقبال طلبات حقيقية؛ الواجهة تمنع الإرسال إلى أن يتم وضع Site key الصحيح. لا تسمح بقواعد كتابة عامة للطلبات أو الملفات.

## الوظائف
- طلب عضوية عام مع مستندات وصور، بعد تهيئة App Check.
- تسجيل دخول الأدمن المقيد بالبريد المحدد، ومراجعة الطلبات ومستنداتها واعتمادها أو رفضها.
- عند الاعتماد يُرسل رابط تسجيل دخول بالبريد للعضو؛ يجب تفعيل Email link في Firebase Authentication.
- تعديل النصوص الرئيسية وإدارة الأخبار من لوحة الإدارة.
- رفع وتغيير صور الأخبار والإعلانات، وإضافة وتعديل وإخفاء صور وبيانات أعضاء مجلس الإدارة.
- الأخبار المنشورة متاحة للقراءة العامة؛ المستندات الخاصة متاحة للأدمن فقط.

## النشر
تُنشر ملفات الواجهة الثابتة إلى GitHub Pages. ملفات `firebase.json` و`.firebaserc` وقواعد Firebase تتيح نشر قواعد الأمان من Firebase CLI. لا يُعد نشر الواجهة وحده كافيًا: يجب إعداد مزودي تسجيل الدخول وApp Check وقاعدة البيانات والتخزين أولًا.

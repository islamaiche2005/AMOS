# نظام Themes

## البنية

Theme يوجد في `themes/<theme-id>`، وله `src` و`dist` و`public` اختياريًا. CLI `theme:create` ينشئ package/tsconfig وHomepage component. `theme:active` يختار Theme، يعالج manifest content، يحدث `config/default.json` ثم يقترح build.

لا يوجد مجلد Themes فعلي في Root الحالي؛ يوجد sample تحت `packages/create-evershop-app/sample/themes/sample` فقط.

## أولوية المكونات

Webpack alias لـ`@components` يضع:

1. Active Theme components.
2. Extension components حسب الترتيب.
3. Core components.

لذلك يمكن Theme أن يستبدل component مطابق المسار أو يضيف route components، من دون تغيير Core. هذا هو المسار الصحيح للهوية والـlayout.

## `theme.json`

Manifest يدعم:

- `theme_name`.
- `version` SemVer إلزامي.
- `widgets[]`: UUID v4، type، name، settings.
- `placements[]`: UUID، widget UUID، route، area، sort order.
- `metafieldDefinitions[]` اختياريًا.

التحقق يشمل structure، UUIDs، uniqueness، parent columns، DB collision وmetafield schema. Widget type unknown يعطي warning فقط لأن CLI لا bootstraps registry.

Theme بلا `theme.json` صالح كـpresentation-only theme.

## install/upgrade protocol

- Fresh install: إدخال widgets/placements مع adoption لما يوجد لنفس Theme.
- Same SemVer: no-op، مع warning إذا تغير content.
- Higher SemVer: three-way diff بين installed snapshot، new manifest وlive DB.
- Lower SemVer: downgrade مرفوض.
- تعديلات التاجر تحفظ عند conflict، ويسجل conflict في audit log.
- transaction واحدة لكل install/upgrade.
- `theme_install_state` يحفظ snapshot، و`theme_install_log` audit.

هذا بروتوكول متقدم يحمي محتوى التاجر عند ترقية Theme.

## Metafields

Metafield declarations خارج content SemVer protocol: تضمن عند activation وكل boot idempotently. إزالة declaration لا تحذف definition؛ تسجل retired وتبقي data/forms. `required:true` ممنوع من manifest لأنه قد يكسر saves القائمة.

## CLI

- create.
- active مع `--dry-run`, `--content-only`, `--yes`.
- status.
- export content.
- uninstall.
- twizz.

Activation يكتب config وقد يشغل build؛ هذه أوامر deployment وليست runtime admin operations.

## تصميم Theme جزائري

يقترح `themes/algeria-store`:

```text
themes/algeria-store/
  package.json
  tsconfig.json
  theme.json
  public/
    fonts/
    images/
  src/
    components/
      common/...
      frontStore/...
    pages/
      all/...
      homepage/...
      productView/...
      checkout/...
```

المسؤوليات:

- هوية بصرية وtypography عربية/لاتينية.
- RTL-safe layout بعد Core direction support.
- Header/Footer/Product/Checkout visual overrides.
- Page Builder starter content في `theme.json`.
- Metafields presentation واستخدامها في cards/product page.
- assets self-hosted وتحسين الصور.

لا تضع في Theme:

- API keys.
- Yalidine/DHD logic.
- database migrations التشغيلية.
- COD risk rules.
- status synchronization.

هذه مسؤولية Extensions.

## مخاطر

- Theme activation يعتمد على build؛ عدم بناء dist يجعل Theme غير فعال أو مكسورًا.
- component overrides path-based قد تنكسر عند إعادة تنظيم Core.
- SemVer downgrade ممنوع، لذا rollback يتطلب إصدارًا أعلى يستعيد المحتوى السابق لا خفض version.
- `theme.json` لا يحمل entity-specific placements؛ route-level فقط.
- لا يوجد locale-specific theme content protocol واضح.

## التوصية

ابدأ Theme جديدًا فوق Core، ولا تعدل `modules/base/pages/frontStore` إلا لإضافة seam عام مثل direction. استعمل `theme:status --dry-run` في CI، وثبت build artifact، واختبر upgrade conflicts على نسخة DB staging.

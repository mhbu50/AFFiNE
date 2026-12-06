# Personal Life OS → AFFiNE: migration spec

Source: Notion page "حياتي | Personal Life OS". Target: AFFiNE workspace c7fb1ea8-de2e-4632-a9f1-6eb1bd5dc8ec on todo.makeenerp.com.

## Status

- 4 pages: created (links below)
- Links between pages: pending, needs the new MCP tools deployed
- 9 databases: pending, needs the new MCP tools deployed

## How Notion features map to AFFiNE

| Notion | AFFiNE |
|---|---|
| Title property | Title column (first column) |
| Select / Status | Select (same options and colors) |
| Multi-select | Multi-select |
| Relation | Multi-select (type the related item's name; filter and group by it) |
| Formula / Rollup | Number, Progress or Select, updated manually |
| Date range (Reviews: الفترة) | Two date columns: start and end |
| Number, Date, Checkbox, Text | Same type |
| Board / Calendar / Table views | Kanban / Calendar / Table views |

## Pages (4)

| Key | Title | Status | Links to |
|---|---|---|---|
| main | [حياتي \| Personal Life OS](https://todo.makeenerp.com/workspace/c7fb1ea8-de2e-4632-a9f1-6eb1bd5dc8ec/3W231RhIhkgPiW3wzIPp0) | created | الرئيسية \| مركز القيادة، لوحة التحكم \| Dashboard، الرؤية الشخصية \| 2027–2036 |
| home | [الرئيسية \| مركز القيادة](https://todo.makeenerp.com/workspace/c7fb1ea8-de2e-4632-a9f1-6eb1bd5dc8ec/hs8PLz0cuMofVzhAprwjL) | created | حياتي \| Personal Life OS، لوحة التحكم \| Dashboard، الرؤية الشخصية \| 2027–2036 |
| dashboard | [لوحة التحكم \| Dashboard](https://todo.makeenerp.com/workspace/c7fb1ea8-de2e-4632-a9f1-6eb1bd5dc8ec/-WNVTdQhxMoQUc9mlTV2D) | created | حياتي \| Personal Life OS، الرئيسية \| مركز القيادة، الرؤية الشخصية \| 2027–2036 |
| vision | [الرؤية الشخصية \| 2027–2036](https://todo.makeenerp.com/workspace/c7fb1ea8-de2e-4632-a9f1-6eb1bd5dc8ec/eX12P4qBnYremnBXZcbTM) | created | حياتي \| Personal Life OS، الرئيسية \| مركز القيادة، لوحة التحكم \| Dashboard |

All 9 databases go at the end of the main page "حياتي | Personal Life OS".

## Databases (9)

### 1. مجالات الحياة | Life Areas

**Title column:** المجال

| Column | Type | Options |
|---|---|---|
| الأولوية | Select | عالية (red)، متوسطة (yellow)، منخفضة (gray) |
| التقييم الحالي | Number |  |
| التقييم المستهدف | Number |  |
| الوصف | Text |  |
| الأهداف | Multi-select |  |
| العادات | Multi-select |  |
| المراجعات | Multi-select |  |
| عدد الأهداف | Number |  |
| متوسط تقدم الأهداف | Progress (0–100) |  |
| ملاحظات | Text |  |

**Views:** كل المجالات (table); حسب الأولوية (kanban, grouped by الأولوية)

**Rows (9):** المهنة والتطور الوظيفي، الاستقلال المالي، ريادة الأعمال والمشاريع، الصحة واللياقة، الأسرة والعلاقات، التعلم والنمو الشخصي، نمط الحياة والسفر والتجارب، العلاقات الاجتماعية والمساهمة المجتمعية، القيم والجانب الروحي

### 2. الأهداف | Goals

**Title column:** اسم الهدف

| Column | Type | Options |
|---|---|---|
| نوع الهدف | Select | رؤية 10 سنوات (purple)، سنوي (blue)، ربع سنوي (green) |
| الحالة | Select | لم يبدأ (gray)، نشط (blue)، متوقف (yellow)، مكتمل (green)، ملغي (red) |
| الأولوية | Select | عالية (red)، متوسطة (yellow)، منخفضة (gray) |
| المجال | Multi-select | المهنة والتطور الوظيفي، الاستقلال المالي، ريادة الأعمال والمشاريع، الصحة واللياقة، الأسرة والعلاقات، التعلم والنمو الشخصي، نمط الحياة والسفر والتجارب، العلاقات الاجتماعية والمساهمة المجتمعية، القيم والجانب الروحي |
| تاريخ البداية | Date |  |
| تاريخ النهاية | Date |  |
| القيمة الحالية | Number |  |
| القيمة المستهدفة | Number |  |
| وحدة القياس | Select | ريال (green)، نسبة (blue)، عدد (purple)، مستوى (yellow)، أخرى (gray) |
| نسبة الإنجاز | Progress (0–100) |  |
| تقدم المشاريع | Progress (0–100) |  |
| مؤشر النجاح | Text |  |
| الوصف | Text |  |
| المشاريع | Multi-select |  |
| العادات | Multi-select |  |
| المراجعات | Multi-select |  |
| الحركات المالية | Multi-select |  |

**Views:** كل الأهداف (table); لوحة الأهداف (kanban, grouped by الحالة); حسب النوع (kanban, grouped by نوع الهدف); الخط الزمني (calendar, dates: تاريخ البداية → تاريخ النهاية)

**Rows:** none (Notion had only "[اختبار]" test rows, not migrated)

### 3. المشاريع | Projects

**Title column:** اسم المشروع

| Column | Type | Options |
|---|---|---|
| الحالة | Select | لم يبدأ (gray)، قيد التنفيذ (blue)، بانتظار (yellow)، متوقف (orange)، مكتمل (green)، ملغي (red) |
| الأولوية | Select | عاجلة (red)، عالية (orange)، متوسطة (yellow)، منخفضة (gray) |
| الهدف | Multi-select |  |
| تاريخ البداية | Date |  |
| الموعد النهائي | Date |  |
| نسبة التقدم | Progress (0–100) |  |
| عدد المهام | Number |  |
| المهام | Multi-select |  |
| الوصف | Text |  |
| ملاحظات | Text |  |

**Views:** لوحة المشاريع (kanban, grouped by الحالة); كل المشاريع (table); المواعيد (calendar, dates: الموعد النهائي)

**Rows:** none (Notion had only "[اختبار]" test rows, not migrated)

### 4. المهام | Tasks

**Title column:** اسم المهمة

| Column | Type | Options |
|---|---|---|
| الحالة | Select | لم تبدأ (gray)، قيد التنفيذ (blue)، بانتظار (yellow)، مكتملة (green)، ملغاة (red) |
| الأولوية | Select | عاجلة (red)، عالية (orange)، متوسطة (yellow)، منخفضة (gray) |
| المشروع | Multi-select |  |
| تاريخ التنفيذ | Date |  |
| تاريخ الاستحقاق | Date |  |
| الوقت المتوقع بالدقائق | Number |  |
| حالة الموعد | Select | متأخرة (red)، اليوم (orange)، قادمة (blue)، بدون موعد (gray) |
| تم الإنجاز | Checkbox |  |
| اليوميات | Multi-select |  |
| ملاحظات | Text |  |

**Views:** مراحل التنفيذ (kanban, grouped by الحالة); كل المهام (table); حسب الأولوية (kanban, grouped by الأولوية); تقويم المهام (calendar, dates: تاريخ الاستحقاق)

**Rows:** none (Notion had only "[اختبار]" test rows, not migrated)

### 5. العادات | Habits

**Title column:** اسم العادة

| Column | Type | Options |
|---|---|---|
| الحالة | Select | نشطة (blue)، متوقفة (gray)، مكتملة (green) |
| التكرار | Select | يومي (green)، أسبوعي (blue)، عدة مرات أسبوعياً (purple)، شهري (yellow) |
| الفترة | Select | صباحاً (yellow)، ظهراً (orange)، مساءً (purple)، مرن (gray) |
| الأيام المستهدفة | Multi-select | السبت (gray)، الأحد (gray)، الاثنين (gray)، الثلاثاء (gray)، الأربعاء (gray)، الخميس (gray)، الجمعة (gray) |
| المجال | Multi-select | المهنة والتطور الوظيفي، الاستقلال المالي، ريادة الأعمال والمشاريع، الصحة واللياقة، الأسرة والعلاقات، التعلم والنمو الشخصي، نمط الحياة والسفر والتجارب، العلاقات الاجتماعية والمساهمة المجتمعية، القيم والجانب الروحي |
| الهدف المرتبط | Multi-select |  |
| سجل التنفيذ | Multi-select |  |
| ملاحظات | Text |  |

**Views:** حسب الفترة (kanban, grouped by الفترة); كل العادات (table)

**Rows:** none (Notion had only "[اختبار]" test rows, not migrated)

### 6. سجل العادات | Habit Log

**Title column:** اسم التسجيل

| Column | Type | Options |
|---|---|---|
| العادة | Multi-select |  |
| التاريخ | Date |  |
| تم التنفيذ؟ | Checkbox |  |
| المدة بالدقائق | Number |  |
| قيمة الإنجاز | Progress (0–100) |  |
| ملاحظات | Text |  |

**Views:** تقويم العادات (calendar, dates: التاريخ); كل التسجيلات (table)

**Rows:** none (Notion had only "[اختبار]" test rows, not migrated)

### 7. اليوميات | Daily Journal

**Title column:** عنوان اليوم

| Column | Type | Options |
|---|---|---|
| التاريخ | Date |  |
| المزاج | Select | ممتاز (green)، جيد (blue)، عادي (gray)، متعب (yellow)، سيئ (red) |
| مستوى الطاقة | Number |  |
| تقييم اليوم | Number |  |
| أهم 3 أولويات | Text |  |
| أهم إنجاز | Text |  |
| المهام المرتبطة | Multi-select |  |
| ملاحظات اليوم | Text |  |

**Views:** تقويم اليوميات (calendar, dates: التاريخ); كل الأيام (table)

**Rows:** none (Notion had only "[اختبار]" test rows, not migrated)

### 8. المراجعات | Reviews

**Title column:** اسم المراجعة

| Column | Type | Options |
|---|---|---|
| نوع المراجعة | Select | أسبوعية (blue)، شهرية (green)، ربع سنوية (purple)، سنوية (orange) |
| بداية الفترة | Date |  |
| نهاية الفترة | Date |  |
| التقييم العام | Number |  |
| المجالات | Multi-select | المهنة والتطور الوظيفي، الاستقلال المالي، ريادة الأعمال والمشاريع، الصحة واللياقة، الأسرة والعلاقات، التعلم والنمو الشخصي، نمط الحياة والسفر والتجارب، العلاقات الاجتماعية والمساهمة المجتمعية، القيم والجانب الروحي |
| الأهداف | Multi-select |  |
| الإنجازات | Text |  |
| التحديات | Text |  |
| الدروس المستفادة | Text |  |
| القرارات القادمة | Text |  |

**Views:** كل المراجعات (table); حسب النوع (kanban, grouped by نوع المراجعة); تقويم المراجعات (calendar, dates: بداية الفترة → نهاية الفترة)

**Rows:** none (Notion had only "[اختبار]" test rows, not migrated)

### 9. الحركات المالية | Finance

**Title column:** وصف الحركة

| Column | Type | Options |
|---|---|---|
| التاريخ | Date |  |
| النوع | Select | دخل (green)، مصروف (red)، ادخار (blue) |
| التصنيف | Select | دخل وظيفي (green)، دخل أعمال (green)، سكن (gray)، طعام (gray)، نقل (gray)، أسرة (pink)، صحة (blue)، تعليم (purple)، سفر (yellow)، استثمار (green)، ادخار (blue)، أخرى (gray) |
| المبلغ | Number |  |
| صافي التدفق | Number |  |
| الشهر | Text |  |
| الهدف المالي | Multi-select |  |
| ملاحظات | Text |  |

**Views:** كل الحركات (table); حسب النوع (kanban, grouped by النوع); تقويم الحركات (calendar, dates: التاريخ)

**Rows:** none (Notion had only "[اختبار]" test rows, not migrated)

## Running the script

Needs Node 18 or newer and a read-write AFFiNE MCP token. `state.json` records what is already created, so a rerun only adds what is missing.

```bash
AFFINE_URL=https://todo.makeenerp.com AFFINE_WORKSPACE_ID=c7fb1ea8-de2e-4632-a9f1-6eb1bd5dc8ec AFFINE_MCP_TOKEN=<token> node migrate.mjs
```

Preview without sending anything: `node migrate.mjs --dry-run`

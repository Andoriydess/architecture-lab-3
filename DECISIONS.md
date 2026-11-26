# Decision log

## Decision 1: Єдине mapping статусів оплати у Payments

**Problem:** Перетворення відповіді Stripe на статус системи було скопійоване в трьох модулях, тому новий статус processing довелося б додавати тричі, і копії могли б розійтися.

**Evidence:** `src/orders/mapPaymentStatus.ts:3-7`, `src/reports/mapPaymentStatus.ts:3-7`, `src/notifications/mapPaymentStatus.ts:3-7` містять ідентичний код.

**Decision:** Залишив одну функцію `normalizeStripeStatus` у Payments, видалив три копії та додав статус processing.

**Why:** Знання про статуси provider має одного власника, тому зміна локалізується в одному файлі (information hiding, design for change).

**Alternative:** Винести спільну функцію в shared/utils.

**Why rejected:** Shared лишив би знання про Stripe поза Payments і погіршив би напрям залежностей.

**Trade-off:** Orders тепер залежить від Payments для отримання статусу, що відповідає ownership.

**Verification:** Чотири unit tests нормалізації; стартові тести проходять.

## Decision 2: Невідомий статус provider нормалізується в failed

**Problem:** Provider може повернути статус, якого система не знає (нова версія API), а замовлення без доведеної оплати не можна вважати підтвердженим.

**Evidence:** У старому `src/orders/mapPaymentStatus.ts:6` будь-який інший стан мовчки ставав failed без явного правила. Тепер правило задокументоване в default-гілці `normalizeStripeStatus`.

**Decision:** Невідомий стан перетворюється на failed (fail-closed).

**Why:** Помилково confirmed замовлення гірше за помилково payment_pending, бо гроші не підтверджені, а поведінка стає передбачуваною.

**Alternative:** Кидати виняток або повертати processing.

**Why rejected:** Виняток перервав би Checkout після списання залишків, а processing приховав би помилку як очікування.

**Trade-off:** Легітимний новий статус тимчасово виглядатиме як failed, доки mapping не оновлять.

**Verification:** Unit test «unknown provider status -> failed».

## Decision 3: Публічний контракт Payments і розрив циклу Orders ↔ Payments

**Problem:** Checkout збирав Stripe payload, Orders імпортував StripeClient, а StripeClient сам змінював стан замовлення, тому Orders і Payments утворювали цикл і знали деталі один одного.

**Evidence:** `src/checkout/CheckoutController.ts:3`, `:22-28`; `src/orders/OrderService.ts:4`, `:8-12`; `src/payments/internal/StripeClient.ts:2`, `:20`.

**Decision:** Створив `src/payments/index.ts` з `authorize(PaymentRequest) → PaymentResult`. Stripe перенесено в internal adapter, `markOrderPaid` і `orderMutations.ts` видалено.

**Why:** Provider-specific знання лишається в Payments, а стан замовлення змінює тільки його власник Orders. Залежність односпрямована: Orders → Payments.

**Alternative:** Залишити StripeClient і лише перейменувати типи.

**Why rejected:** Це не прибирало б витік деталей і цикл.

**Trade-off:** З'явилися додатковий шар adapter і перетворення даних.

**Verification:** Усі тести проходять; зовнішні модулі не імпортують `payments/internal`.

## Decision 4: Inventory володіє залишками (операція reserve)

**Problem:** Orders сам читав і записував stock. На кошику з кількох позицій перша списувалася ще до перевірки наступних, тож при помилці залишки змінювалися частково, а правило available ≥ 0 ніхто не гарантував.

**Evidence:** `src/orders/OrderService.ts:16-26`; `src/inventory/StockRepository.ts:8-11` (відкритий `updateAvailable`).

**Decision:** Додав `Inventory.reserve`: спочатку агрегує та перевіряє всі позиції, лише потім списує. `StockRepository` перенесено в internal.

**Why:** Інваріант захищає модуль-власник, тому обійти його зовнішнім записом неможливо (ownership).

**Alternative:** Перевірка в OrderService із відкатом при помилці.

**Why rejected:** Правило лишилося б в Orders, а відкат легко забути.

**Trade-off:** Рішення працює в одному процесі; для окремої БД Inventory знадобиться розподілена резервація.

**Verification:** Тест «out-of-stock без часткової зміни залишків».

## Decision 5: Чистий calculateTotal

**Problem:** `calculateTotal` читав runtimeConfig, мутував вхідні lines і писав в auditLog, тому результат залежав від прихованого стану, а тест мусив готувати глобальні змінні.

**Evidence:** `src/shared/calculateTotal.ts:15`, `:19-20`, `:21`.

**Decision:** Tax і discount передаються аргументом pricing, функція повертає нові рядки без мутації, а запис в auditLog виконує CheckoutController після обчислення. Файл перенесено з shared у checkout.

**Why:** Результат можна передбачити, читаючи лише функцію та її аргументи (local reasoning).

**Alternative:** Залишити читання config усередині, прибравши тільки мутацію.

**Why rejected:** Прихована залежність від глобального стану лишилася б.

**Trade-off:** Checkout тепер відповідає за збір pricing і логування.

**Verification:** Тести детермінованості, frozen-input і незмінності auditLog.

## AI review

**Корисна пропозиція:** у `reserve` спочатку агрегувати кількість за `productId`. Інакше два рядки з одним товаром проходили б перевірку по одному і разом перевищували залишок.

**Відхилена пропозиція:** додати DI-контейнер і реєстр provider-ів або винести mapping статусів у `shared/utils`. Перше було б overengineering для двох adapters (достатньо фабрики `createPaymentService`), друге погіршувало б dependency direction.

**Як перевіряв згенероване рішення:** запускав `npm test` (стартові функціональні тести без змін), додав власні тести на кожну зміну, переглядав diff і шукав імпорти `payments/internal` та `database.stock` поза власниками модулів.
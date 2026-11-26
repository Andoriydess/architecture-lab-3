# Architecture review

> Заповнює студент. Не описуйте лише назву принципу: покажіть причинно-наслідковий зв'язок між кодом, ризиком і виправленням.

| # | Principle | Evidence (file:line) | Practical risk | Fix |
|---|---|---|---|---|
| 1 | Information hiding / explicit contracts | `src/checkout/CheckoutController.ts:3`, `:22-28` | Controller імпортує Stripe-тип і сам збирає `StripePayload` (`amount` у копійках, `metadata`). Підтримка другого provider змусить змінювати Checkout, тобто знання про provider витікає за межі Payments. | Ввести provider-neutral `PaymentRequest` у публічному API Payments. Checkout не знає, який provider використовується. |
| 2 | Low coupling | `src/orders/OrderService.ts:4`, `:8-12` | Orders залежить від конкретного `StripeClient`. Заміна або додавання provider вимагає правок в Orders, а тести Orders неможливо ізолювати від Stripe. | Orders викликає лише публічний контракт Payments (`authorize`), конкретний provider підставляється ззовні. |
| 3 | Dependency direction (cycle) | `src/payments/internal/StripeClient.ts:2`, `:20` разом із `src/orders/OrderService.ts:4` | Утворюється цикл Orders → Payments → Orders: Payments сам змінює стан замовлення (`markOrderPaid`). Щоб зрозуміти оплату, треба читати обидва модулі; зміна статусів Orders ламає Payments. | Payments лише повертає нормалізований статус. Стан замовлення змінює тільки Orders. Залежність односпрямована: Orders → Payments. |
| 4 | Ownership | `src/orders/OrderService.ts:16-26`, `src/inventory/StockRepository.ts:8-11` | Orders читає й записує stock напряму, а `updateAvailable` дозволяє записати будь-яке значення (навіть `< 0`). Інваріант `available ≥ 0` ніхто не захищає. Крім того, на кошику з двома позиціями перша вже списана, коли друга кидає помилку, тому залишки змінюються частково. | Inventory володіє stock і дає операцію `reserve`, яка резервує всі позиції або жодної. Прямий запис закрито. |
| 5 | Local reasoning | `src/shared/calculateTotal.ts:15` (мутація `line.lineTotal`), `:19-20` (читає `runtimeConfig`), `:21` (пише в `auditLog`) | Результат залежить від прихованого глобального стану. Тест мусить готувати globals, а виклик непомітно змінює дані запиту й додає запис у лог. | Передавати tax і discount аргументом, не мутувати вхід, повертати значення. Логування виконувати після обчислення, в оркестрації. |
| 6 | Design for change (дублювання знання) | `src/orders/mapPaymentStatus.ts:3-7`, `src/reports/mapPaymentStatus.ts:3-7`, `src/notifications/mapPaymentStatus.ts:3-7` | Три ідентичні копії mapping provider-статусів. Додавання `processing` або нового provider треба зробити у трьох місцях, і якщо забути одне, модулі розійдуться в трактуванні статусу. Усі три також імпортують `payments/internal`. | Одне місце в Payments, яке перетворює provider response на стабільний статус системи. |


## Change impact prediction (заповнити до реалізації change request)

**Requirement:** підтримати другий payment provider і новий нормалізований статус `processing`; Checkout API та поведінка наявних сценаріїв `paid` / `failed` не змінюються; provider-specific payload, response і status names не виходять за межі Payments.

**Expected files:**

- `src/payments/*`: новий публічний API (`index.ts`, контракт), adapter для Stripe і для другого provider, єдиний mapping статусів, `internal/StripeClient.ts` (прибрати залежність від Orders);
- `src/orders/OrderService.ts`: використовує публічний контракт Payments, прибирає Stripe-залежність;
- `src/checkout/CheckoutController.ts`: більше не будує `StripePayload`;
- видалення дублікатів `mapPaymentStatus.ts` у `orders`, `reports`, `notifications` та `orders/internal/orderMutations.ts`;
- нові тести для нормалізації статусів і для обох providers.

**Modules that should not change:**

- `inventory`: логіка залишків не залежить від provider (змінюється лише в межах окремого завдання про ownership);
- `database.ts`, `config.ts`: provider-agnostic;
- `calculateTotal`: розрахунок total не залежить від способу оплати;
- публічна відповідь Checkout (`orderId`, `status`, `total`, `paymentStatus`);
- наявні функціональні тести (мають проходити без змін).

## Actual impact (заповнити після реалізації)


**Actual files changed:**
- Payments (нові): `src/payments/contract.ts`, `src/payments/index.ts`, `src/payments/internal/StripeAdapter.ts`, `src/payments/internal/normalizeStripeStatus.ts`.
- Payments (змінено): `src/payments/internal/StripeClient.ts` (прибрано залежність від Orders).
- Orders: `src/orders/OrderService.ts` (використовує публічні контракти Payments і Inventory).
- Checkout: `src/checkout/CheckoutController.ts`; `calculateTotal.ts` перенесено з `src/shared/` у `src/checkout/` і зроблено чистим.
- Inventory: новий `src/inventory/index.ts` (`reserve`, `getAvailable`, `setStock`); `StockRepository.ts` перенесено в `src/inventory/internal/`.
- `src/demo.ts` (seed залишків через публічний API Inventory).
- Видалено: `src/orders/mapPaymentStatus.ts`, `src/reports/mapPaymentStatus.ts`, `src/notifications/mapPaymentStatus.ts`, `src/orders/internal/orderMutations.ts`.
- Тести: `tests/payments.status.test.ts`, `tests/inventory.test.ts`, `tests/calculateTotal.test.ts`, `tests/checkout.contract.test.ts`.

**Difference from prediction and explanation:**
- Прогноз стосувався лише change request (другий provider і `processing`). Він збігся для Payments, Orders і Checkout, а також для `database.ts` та `config.ts`, які не змінилися. Reports і Notifications змінилися тільки видаленням дублікатів mapping.
- Прогноз не передбачав змін в `inventory` і `calculateTotal`, бо вони не залежать від provider. Їх змінили окремі вимоги рівня 75 (ownership залишків і local reasoning), а не change request.
- Непередбачена зміна: `src/demo.ts`. Він записував у `database.stock` напряму, тож після закриття прямого доступу до сховища Inventory його довелося перевести на публічний API.
- Непередбачене перенесення: `calculateTotal` із `shared/` у `checkout/`, бо його використовує лише Checkout, а `shared/` стимулює залежності без власника.
- Висновок: change request сам по собі зачепив би лише Payments, Orders і Checkout. Решту змін спричинили вимоги про межі модулів, а не додавання provider, тобто зміна provider тепер локалізована в Payments.

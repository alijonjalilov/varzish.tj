/** Default editable store content. All of it can be changed in /admin/settings. */
export const DEFAULT_SETTINGS: Record<string, unknown> = {
  storeName: "Varzish TJ",
  phone: "",
  phone2: "",
  email: "",
  workingHours: { tg: "Ҳар рӯз, 09:00–20:00", ru: "Ежедневно, 09:00–20:00", en: "Daily, 09:00–20:00" },
  address: { tg: "Душанбе, Тоҷикистон", ru: "Душанбе, Таджикистан", en: "Dushanbe, Tajikistan" },
  socials: { instagram: "", telegram: "", whatsapp: "", facebook: "", tiktok: "" },
  about: {
    tg: "Varzish TJ — мағозаи онлайни молҳои варзишӣ. Мо барои футбол, фитнес, шиноварӣ, теннис, туризм ва даҳҳо намуди дигари варзиш ҳама чизи заруриро ҷамъ овардем. Фармоишро дар чанд дақиқа бе бақайдгирӣ расмӣ кунед, пардохт — ҳангоми гирифтан.",
    ru: "Varzish TJ — интернет-магазин спортивных товаров. Мы собрали всё необходимое для футбола, фитнеса, плавания, тенниса, туризма и десятков других видов спорта. Оформите заказ за пару минут без регистрации, оплата — при получении.",
    en: "Varzish TJ is an online sports store. We bring together everything you need for football, fitness, swimming, tennis, hiking and dozens of other sports. Place an order in minutes without registration and pay on delivery.",
  },
  deliveryInfo: {
    tg: "Расонидан дар Душанбе — 20 сомонӣ.\nРасонидан ба дигар шаҳру ноҳияҳои Тоҷикистон тавассути интиқолдиҳандагон ва таксиҳо анҷом дода мешавад; нархро менеҷер пас аз тасдиқи фармоиш муайян мекунад.\nБарои молҳои калонҳаҷм (роҳчаҳои давидан, тренажёрҳо, ҳавзҳо, мизҳои билярд) нархи расонидан бо созиш аст — тахминан аз 50 сомонӣ.\nГирифтани мустақил аз нуқтаи мо дар Душанбе ройгон аст.\nПардохт — ҳангоми гирифтани фармоиш.",
    ru: "Доставка по Душанбе — 20 сомони.\nДоставка в другие города и районы Таджикистана выполняется через перевозчиков и таксистов; стоимость определяет менеджер после подтверждения заказа.\nДля крупногабаритных товаров (беговые дорожки, тренажёры, бассейны, бильярдные столы) стоимость доставки договорная — ориентировочно от 50 сомони.\nСамовывоз из нашей точки в Душанбе — бесплатно.\nОплата — при получении заказа.",
    en: "Delivery in Dushanbe — 20 TJS.\nDelivery to other cities and districts of Tajikistan is handled by carriers and taxi drivers; the manager sets the price after confirming the order.\nFor oversized items (treadmills, gym machines, pools, billiard tables) delivery is negotiable — approximately from 50 TJS.\nPickup from our point in Dushanbe is free.\nPayment is made on delivery.",
  },
  privacy: {
    tg: "Кадом маълумотро ҷамъ меорем: ном, рақами телефон, шаҳр, суроғаи расонидан ва шарҳи фармоиш — танҳо он чизе, ки барои иҷрои фармоиш лозим аст. Ҳангоми навиштани фикр — ном ва матни фикр.\nБарои чӣ: барои тамос бо шумо, тасдиқ ва расонидани фармоиш. Ном, телефон ва суроғаи шумо ба расонандаи мо, ки фармоишро меорад, дода мешавад. Маълумот ба шахсони сеюм фурӯхта намешавад ва барои реклама истифода намешавад.\nКуки ва браузер: сайт танҳо кукиҳои зарурӣ истифода мебарад — забони интихобшуда ва вуруди кормандон ба панели идоракунӣ. Сабад ва писандидаҳо дар браузери шумо нигоҳ дошта мешаванд ва ба мо фиристода намешаванд. Мо кукиҳои таблиғотӣ ва пайгирӣ надорем.\nРозигӣ: ҳангоми фармоиш ва навиштани фикр шумо бо гузоштани аломат ба коркарди маълумоти шахсӣ розигӣ медиҳед.\nҲуқуқҳои шумо: барои дидан, ислоҳ ё нест кардани маълумоти худ бо мо тамос гиред (Контактҳо).",
    ru: "Какие данные мы собираем: имя, номер телефона, город, адрес доставки и комментарий к заказу — только то, что нужно для выполнения заказа. При отправке отзыва — имя и текст отзыва.\nЗачем: чтобы связаться с вами, подтвердить и доставить заказ. Имя, телефон и адрес передаются нашему доставщику, который везёт заказ. Данные не продаются третьим лицам и не используются для рекламы.\nCookie и браузер: сайт использует только необходимые cookie — выбранный язык и вход сотрудников в панель управления. Корзина и избранное хранятся в вашем браузере и нам не отправляются. Рекламных и следящих cookie нет.\nСогласие: при оформлении заказа и отправке отзыва вы даёте согласие на обработку персональных данных, поставив галочку.\nВаши права: чтобы посмотреть, исправить или удалить свои данные, свяжитесь с нами (раздел «Контакты»).",
    en: "What we collect: name, phone number, city, delivery address and order comment — only what is needed to fulfil your order. When you post a review — your name and the review text.\nWhy: to contact you, confirm and deliver your order. Your name, phone and address are shared with our courier who delivers the order. Data is never sold to third parties or used for advertising.\nCookies and your browser: the site uses only necessary cookies — your chosen language and staff sign-in to the admin panel. Your cart and favorites are stored in your browser and are not sent to us. There are no advertising or tracking cookies.\nConsent: by ticking the box when ordering or posting a review you agree to the processing of your personal data.\nYour rights: to see, correct or delete your data, contact us (see Contacts).",
  },

  terms: {
    tg: "Нархҳо дар сайт бо сомонии тоҷикӣ (TJS) нишон дода шудаанд. Фармоиш пас аз тасдиқ аз ҷониби менеҷер эътибор пайдо мекунад. Пардохт ҳангоми гирифтан анҷом дода мешавад. Мавҷудияти мол ва нархи расонидан ба минтақаҳо ҳангоми тасдиқ дақиқ карда мешаванд.",
    ru: "Цены на сайте указаны в таджикских сомони (TJS). Заказ считается принятым после подтверждения менеджером. Оплата производится при получении. Наличие товара и стоимость доставки в регионы уточняются при подтверждении.",
    en: "Prices on the website are in Tajik somoni (TJS). An order is accepted once confirmed by a manager. Payment is made on delivery. Availability and regional delivery cost are confirmed at that time.",
  },
  seoTitle: { tg: "", ru: "", en: "" },
  seoDescription: { tg: "", ru: "", en: "" },
};

export const DEFAULT_ADVANTAGES = {
  tg: [
    { icon: "grid", title: "Интихоби васеъ", text: "Молҳо барои зиёда аз 19 намуди варзиш" },
    { icon: "click", title: "Фармоиши осон", text: "Бе бақайдгирӣ, дар 2 дақиқа" },
    { icon: "truck", title: "Расонидан дар Тоҷикистон", text: "Душанбе ва ҳамаи шаҳру ноҳияҳо" },
    { icon: "wallet", title: "Пардохт ҳангоми гирифтан", text: "Аввал мебинед — баъд пардохт мекунед" },
  ],
  ru: [
    { icon: "grid", title: "Широкий ассортимент", text: "Товары для 19+ видов спорта" },
    { icon: "click", title: "Удобное оформление", text: "Без регистрации, за 2 минуты" },
    { icon: "truck", title: "Доставка по Таджикистану", text: "Душанбе и все города и районы" },
    { icon: "wallet", title: "Оплата при получении", text: "Сначала смотрите — потом платите" },
  ],
  en: [
    { icon: "grid", title: "Wide range", text: "Gear for 19+ sports" },
    { icon: "click", title: "Easy checkout", text: "No sign-up, done in 2 minutes" },
    { icon: "truck", title: "Delivery across Tajikistan", text: "Dushanbe and every city and district" },
    { icon: "wallet", title: "Pay on delivery", text: "See it first — then pay" },
  ],
};

/** Earlier default privacy texts — replaced automatically by the seed if the owner never edited them. */
export const OLD_PRIVACY: Record<string, string> = { tg: "Мо танҳо маълумотеро ҷамъ меорем, ки барои иҷрои фармоиш зарур аст: ном, рақами телефон, шаҳр ва суроғаи расонидан. Ин маълумот ба шахсони сеюм фурӯхта намешавад ва танҳо барои тамос бо шумо ва расонидани фармоиш истифода мешавад. Писандидаҳо ва сабад дар браузери шумо нигоҳ дошта мешаванд. Барои нест кардани маълумоти худ бо мо тамос гиред.", ru: "Мы собираем только данные, необходимые для выполнения заказа: имя, номер телефона, город и адрес доставки. Эти данные не продаются третьим лицам и используются только для связи с вами и доставки заказа. Избранное и корзина хранятся в вашем браузере. Чтобы удалить свои данные, свяжитесь с нами.", en: "We only collect the data needed to fulfil your order: name, phone number, city and delivery address. This data is never sold to third parties and is used only to contact you and deliver your order. Favorites and cart are stored in your browser. To delete your data, please contact us." };

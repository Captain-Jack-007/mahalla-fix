import type { TranslationDictionary } from "./uz";

export const ru: TranslationDictionary = {
  localeName: "Русский",
  product: {
    name: "Mahalla Fix",
    short: "Фото, местоположение и обращение в одном месте."
  },
  language: {
    label: "Язык",
    uz: "O'zbekcha",
    ru: "Русский"
  },
  common: {
    back: "Назад",
    retry: "Повторить",
    continue: "Продолжить",
    edit: "Изменить",
    refresh: "Обновить",
    close: "Закрыть",
    manual: "Вручную",
    all: "Все",
    start: "Начать",
    loading: "Загрузка",
    ticket: "Номер обращения",
    ai: "ИИ",
    selected: "Выбрано"
  },
  steps: {
    photo: "Фото",
    location: "Местоположение",
    analysis: "Анализ ИИ",
    review: "Проверка",
    submitted: "Отправлено"
  },
  home: {
    title: "Сообщите о проблеме в вашем районе",
    subtitle: "Загрузите фото, укажите местоположение и отправьте обращение.",
    primary: "Сообщить о проблеме",
    myReports: "Мои обращения",
    openReports: "открытых обращений",
    step1Title: "Загрузите фото",
    step1Text: "Выберите снимок, на котором проблема хорошо видна.",
    step2Title: "Укажите место",
    step2Text: "Определите точку через GPS или выберите ее на карте.",
    step3Title: "Отправьте обращение",
    step3Text: "ИИ подготовит описание, а вы проверите и подтвердите.",
    emptyTitle: "Обращений пока нет",
    emptyText: "Если вы заметили проблему, отправьте фото и укажите местоположение.",
    recent: "Последние обращения"
  },
  upload: {
    title: "Загрузить фото",
    text: "Выберите фото из камеры или галереи, чтобы проблема была видна ясно.",
    chooser: "Выбрать из камеры или галереи",
    helper: "JPEG, PNG или WebP. До 10 МБ.",
    replace: "Заменить фото",
    previewAlt: "Выбранное фото проблемы"
  },
  location: {
    title: "Подтвердите местоположение",
    text: "Мы используем геолокацию, чтобы указать место обращения. Локация будет связана только с этим обращением.",
    detect: "Определить местоположение",
    mapHint: "Нажмите на место на карте",
    summary: "Выбранные координаты",
    latitude: "Широта",
    longitude: "Долгота",
    analyze: "Проанализировать фото",
    mapLoading: "Карта загружается",
    mapUnavailable: "Если карта не загрузилась, попробуйте еще раз."
  },
  analysis: {
    title1: "Анализируем изображение",
    title2: "Определяем тип проблемы",
    title3: "Готовим текст обращения",
    text: "Черновик сохранен. После анализа вы сможете проверить данные."
  },
  review: {
    title: "Проверьте обращение",
    text: "Обращение будет создано только после вашего подтверждения.",
    category: "Категория",
    severity: "Уровень опасности",
    department: "Ответственная служба",
    confidence: "Точность ИИ",
    description: "Описание",
    officialDescription: "Официальное описание",
    location: "Местоположение",
    lowConfidenceTitle: "Результат ИИ недостаточно точный",
    lowConfidenceText: "Проверьте и подтвердите категорию.",
    lowConfidenceConfirm: "Я проверил категорию и описание",
    submit: "Отправить обращение"
  },
  success: {
    title: "Ваше обращение отправлено",
    ticketLabel: "Номер обращения:",
    adminWarning: "Обращение создано, но не удалось отправить его в группу операторов.",
    viewTicket: "Открыть обращение",
    newReport: "Новое обращение",
    home: "Главная"
  },
  reports: {
    title: "Мои обращения",
    text: "Здесь показаны только обращения, отправленные вами.",
    emptyTitle: "Обращений пока нет",
    emptyText: "Если вы заметили проблему, отправьте фото и укажите местоположение.",
    errorTitle: "Не удалось загрузить обращения"
  },
  detail: {
    imageAlt: "Фото обращения",
    currentStatus: "Текущий статус",
    statusHistory: "История статусов",
    createdAt: "Дата создания",
    noHistory: "Истории статусов пока нет",
    notFound: "Обращение не найдено"
  },
  status: {
    submitted: "Отправлено",
    accepted: "Принято",
    in_progress: "В работе",
    resolved: "Решено",
    rejected: "Отклонено"
  },
  severity: {
    critical: "Критический",
    high: "Высокий",
    medium: "Средний",
    low: "Низкий"
  },
  category: {
    road_pothole: "Яма на дороге",
    broken_streetlight: "Не работает уличный фонарь",
    water_leak: "Утечка воды",
    gas_leak: "Утечка газа",
    waste_overflow: "Проблема с мусором",
    damaged_sidewalk: "Поврежденный тротуар",
    open_manhole: "Открытый люк",
    fallen_tree: "Упавшее дерево",
    other: "Другая проблема"
  },
  department: {
    road_pothole: "Служба ремонта дорог",
    broken_streetlight: "Служба освещения",
    water_leak: "Водоснабжение",
    gas_leak: "Газовая служба",
    waste_overflow: "Санитарная очистка",
    damaged_sidewalk: "Благоустройство",
    open_manhole: "Коммунальная служба",
    fallen_tree: "Благоустройство",
    other: "Общая диспетчерская"
  },
  safety: {
    warning: "Если существует непосредственная опасность, немедленно обратитесь в соответствующую экстренную службу. Mahalla Fix не заменяет экстренные службы."
  },
  errors: {
    authFailed: "Не удалось подтвердить сессию Telegram",
    authTitle: "Сессия не подтверждена",
    authChecking: "Проверяем сессию Telegram Mini App.",
    telegramContextMissing: "Контекст Telegram Mini App не найден. Откройте приложение через кнопку в Telegram-боте.",
    invalidImage: "Выберите фото в формате JPEG, PNG или WebP.",
    oversizedImage: "Размер фото не должен превышать 10 МБ.",
    authNotReady: "Сессия Telegram еще не готова.",
    uploadFailed: "Не удалось загрузить фото.",
    geolocationUnsupported: "Браузер не поддерживает геолокацию. Выберите точку на карте вручную.",
    geolocationDenied: "Доступ к геолокации не предоставлен. Выберите точку на карте вручную.",
    imageAndLocationRequired: "Нужно выбрать фото и местоположение.",
    manualDescription: "Выберите категорию и опишите проблему.",
    aiFailed: "Не удалось проанализировать фото. Попробуйте еще раз или выберите категорию вручную.",
    descriptionTooShort: "Описание должно содержать не менее 10 символов.",
    lowConfidence: "Результат ИИ недостаточно точный. Проверьте и подтвердите категорию.",
    ticketCreateFailed: "Не удалось отправить обращение.",
    ticketOpenFailed: "Не удалось открыть обращение.",
    requestFailed: "Не удалось выполнить запрос"
  }
};

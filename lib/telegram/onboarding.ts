import { env } from "@/lib/env";
import { escapeHtml } from "./bot-api";

export type BotLocale = "uz" | "ru";
export type BotCommand = "start" | "help" | "reports" | "language";

export type ParsedBotCommand = {
  command: BotCommand;
  payload: string | null;
};

type ReplyMarkup = {
  inline_keyboard: Array<Array<{
    text: string;
    callback_data?: string;
    web_app?: { url: string };
  }>>;
};

export function parseBotCommand(text: string | undefined, botUsername = env.TELEGRAM_BOT_USERNAME): ParsedBotCommand | null {
  const trimmed = text?.trim();
  if (!trimmed?.startsWith("/")) return null;

  const [rawCommand, ...payloadParts] = trimmed.split(/\s+/);
  if (!rawCommand) return null;
  const match = rawCommand.match(/^\/([a-zA-Z]+)(?:@([A-Za-z0-9_]+))?$/);
  if (!match) return null;

  const command = match[1]?.toLowerCase();
  const mentionedUsername = match[2]?.toLowerCase();
  if (mentionedUsername && botUsername && mentionedUsername !== botUsername.replace(/^@/, "").toLowerCase()) return null;
  if (!isBotCommand(command)) return null;

  return {
    command,
    payload: payloadParts.length ? payloadParts.join(" ") : null
  };
}

export function resolveBotLocale(input: {
  savedPreference?: string | null;
  telegramLanguageCode?: string | null;
}): BotLocale {
  if (isBotLocale(input.savedPreference)) return input.savedPreference;
  return input.telegramLanguageCode?.toLowerCase().startsWith("ru") ? "ru" : "uz";
}

export function isBotLocale(value: unknown): value is BotLocale {
  return value === "uz" || value === "ru";
}

export function buildWelcomeMessage(input: {
  locale: BotLocale;
  firstName: string;
  appUrl?: string;
}) {
  const firstName = escapeHtml(input.firstName || fallbackName(input.locale));
  return {
    text: input.locale === "ru"
      ? [
        `Здравствуйте, ${firstName}! 👋`,
        "",
        "С помощью Mahalla Fix вы можете быстро сообщить о коммунальной или инфраструктурной проблеме в вашем районе.",
        "",
        "📷 Сфотографируйте проблему",
        "📍 Укажите местоположение",
        "🤖 ИИ определит тип проблемы",
        "📋 Отслеживайте статус обращения",
        "",
        "Нажмите кнопку ниже, чтобы начать."
      ].join("\n")
      : [
        `Assalomu alaykum, ${firstName}! 👋`,
        "",
        "Mahalla Fix orqali hududingizdagi kommunal va infratuzilma muammolari haqida tezkor xabar berishingiz mumkin.",
        "",
        "📷 Muammoni rasmga oling",
        "📍 Joylashuvni belgilang",
        "🤖 AI muammo turini aniqlaydi",
        "📋 Murojaat holatini kuzatib boring",
        "",
        "Boshlash uchun quyidagi tugmani bosing."
      ].join("\n"),
    reply_markup: mainKeyboard(input.locale, input.appUrl)
  };
}

export function buildHelpMessage(input: { locale: BotLocale; appUrl?: string }) {
  return {
    text: input.locale === "ru"
      ? [
        "<b>Как работает Mahalla Fix</b>",
        "",
        "1. Откройте Mini App.",
        "2. Загрузите или сделайте фото проблемы.",
        "3. Укажите местоположение через GPS или выберите точку на карте.",
        "4. ИИ определит категорию, уровень опасности и ответственную службу.",
        "5. Проверьте описание и отправьте обращение.",
        "6. Следите за статусом в разделе «Мои обращения».",
        "",
        "<b>Важно:</b> Mahalla Fix не заменяет экстренные службы. Если есть непосредственная опасность, сразу обратитесь в соответствующую экстренную службу."
      ].join("\n")
      : [
        "<b>Mahalla Fix qanday ishlaydi</b>",
        "",
        "1. Mini App'ni oching.",
        "2. Muammo rasmini yuklang yoki rasmga oling.",
        "3. GPS orqali joylashuvni belgilang yoki xaritadan nuqta tanlang.",
        "4. AI muammo turi, xavflilik darajasi va mas'ul xizmatni aniqlaydi.",
        "5. Tavsifni tekshirib, murojaatni yuboring.",
        "6. Holatni «Mening murojaatlarim» bo'limida kuzatib boring.",
        "",
        "<b>Muhim:</b> Mahalla Fix favqulodda xizmat o'rnini bosmaydi. Bevosita xavf bo'lsa, darhol tegishli tezkor xizmatga murojaat qiling."
      ].join("\n"),
    reply_markup: mainKeyboard(input.locale, input.appUrl)
  };
}

export function buildReportsMessage(input: { locale: BotLocale; appUrl?: string }) {
  const appUrl = normalizeAppUrl(input.appUrl);
  return {
    text: input.locale === "ru"
      ? "Ваши обращения можно открыть через кнопку ниже."
      : "Murojaatlaringizni quyidagi tugma orqali ochishingiz mumkin.",
    reply_markup: {
      inline_keyboard: [[{
        text: input.locale === "ru" ? "Мои обращения" : "Mening murojaatlarim",
        web_app: { url: `${appUrl}/reports` }
      }]]
    } satisfies ReplyMarkup
  };
}

export function buildLanguageSelectMessage(locale: BotLocale) {
  return {
    text: locale === "ru" ? "Выберите язык:" : "Tilni tanlang:",
    reply_markup: {
      inline_keyboard: [[
        { text: "O'zbekcha", callback_data: "language:uz" },
        { text: "Русский", callback_data: "language:ru" }
      ]]
    } satisfies ReplyMarkup
  };
}

function mainKeyboard(locale: BotLocale, appUrl?: string): ReplyMarkup {
  const normalizedAppUrl = normalizeAppUrl(appUrl);
  return {
    inline_keyboard: locale === "ru"
      ? [
        [{ text: "Сообщить о проблеме", web_app: { url: `${normalizedAppUrl}/report` } }],
        [{ text: "Мои обращения", web_app: { url: `${normalizedAppUrl}/reports` } }],
        [{ text: "Сменить язык", callback_data: "language:select" }]
      ]
      : [
        [{ text: "Muammo haqida xabar berish", web_app: { url: `${normalizedAppUrl}/report` } }],
        [{ text: "Mening murojaatlarim", web_app: { url: `${normalizedAppUrl}/reports` } }],
        [{ text: "Tilni o‘zgartirish", callback_data: "language:select" }]
      ]
  };
}

function normalizeAppUrl(appUrl = env.NEXT_PUBLIC_APP_URL): string {
  return appUrl.replace(/\/+$/, "");
}

function fallbackName(locale: BotLocale): string {
  return locale === "ru" ? "друг" : "do'stim";
}

function isBotCommand(value: string | undefined): value is BotCommand {
  return value === "start" || value === "help" || value === "reports" || value === "language";
}

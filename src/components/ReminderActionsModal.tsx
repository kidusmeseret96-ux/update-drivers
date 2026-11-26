import React, {useEffect, useState} from 'react';
import {Check, Copy, MessageCircle, MessageSquare, Send} from 'lucide-react';
import {LANGUAGE_OPTIONS, translate} from '../i18n/translations';
import type {LanguageCode} from '../types/ada';
import {
  buildSmsUrl,
  buildTelegramShareUrl,
  buildWhatsAppUrl,
} from '../utils/adaCalculations';
import {ModalShell} from './ModalShell';

interface ReminderActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  recipientName: string;
  phone?: string;
  defaultMessage: string;
  language: LanguageCode;
  onBuildMessageForLang?: (lang: LanguageCode) => string;
}

export const ReminderActionsModal: React.FC<ReminderActionsModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  recipientName,
  phone,
  defaultMessage,
  language,
  onBuildMessageForLang,
}) => {
  const [msgLang, setMsgLang] = useState<LanguageCode>(language);
  const [messageText, setMessageText] = useState(defaultMessage);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMsgLang(language);
    setMessageText(defaultMessage);
    setCopied(false);
  }, [isOpen, defaultMessage, language]);

  const handleLangChange = (nextLang: LanguageCode) => {
    setMsgLang(nextLang);
    if (onBuildMessageForLang) {
      setMessageText(onBuildMessageForLang(nextLang));
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = messageText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title={title}
      subtitle={subtitle ?? `${recipientName}${phone ? ` · ${phone}` : ''}`}
      onClose={onClose}
      closeLabel={translate(language, 'close')}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {onBuildMessageForLang && (
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Message Language
            </p>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleLangChange(opt.code)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    msgLang === opt.code
                      ? 'border-[#0B2C5D] bg-[#0B2C5D] text-white dark:border-sky-500 dark:bg-[#034EA2]'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {opt.nativeLabel}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Reminder Message
          </label>
          <textarea
            rows={5}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          {!phone && (
            <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">
              No phone number is saved for this member. You can still copy or share via Telegram.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Text</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildSmsUrl(phone, messageText)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <MessageSquare className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              SMS
            </a>
            <a
              href={buildTelegramShareUrl(messageText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0088CC] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <Send className="h-3.5 w-3.5" />
              Telegram
            </a>
            <a
              href={buildWhatsAppUrl(phone, messageText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

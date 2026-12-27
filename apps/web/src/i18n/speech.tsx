"use client"

import type { Language } from "@rent/domain"
import { UiLanguage } from "@rent/ui"
import { type Messages, NextIntlClientProvider } from "next-intl"
import type { ReactNode } from "react"

export const Speech = ({ language, messages, children }: { readonly language: Language; readonly messages: Messages; readonly children: ReactNode }) => (
  <NextIntlClientProvider locale={language} messages={messages} timeZone="Asia/Jakarta">
    <UiLanguage value={language}>{children}</UiLanguage>
  </NextIntlClientProvider>
)

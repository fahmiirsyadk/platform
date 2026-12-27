export const phoneGroups = [3, 4, 5]

export const localDigits = (digits: string): string => digits.replace(/^(62|0)+/, "").slice(0, 13)

export const readablePhone = (typed: string): string => `+62 ${localDigits(typed.replace(/\D/g, "")).replace(/^(\d{3})(\d{4})(\d+)$/, "$1 $2 $3")}`

export const phone = (typed: string): string => typed.trim().replace(/^8/, "08")

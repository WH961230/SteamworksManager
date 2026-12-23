import { useState } from 'react'

export type Currency = 'USD' | 'CNY'

const CUR_KEY = 'steamline:currency'
const RATE_KEY = 'steamline:usdCny'
export const DEFAULT_RATE = 7.2

export const getCurrency = (): Currency => {
  try {
    return localStorage.getItem(CUR_KEY) === 'CNY' ? 'CNY' : 'USD'
  } catch {
    return 'USD'
  }
}

export const getRate = (): number => {
  try {
    const value = Number(localStorage.getItem(RATE_KEY))
    return Number.isFinite(value) && value > 0 ? value : DEFAULT_RATE
  } catch {
    return DEFAULT_RATE
  }
}

export const setCurrency = (currency: Currency) => {
  try {
    localStorage.setItem(CUR_KEY, currency)
  } catch {
    /* ignore */
  }
}

export const setRate = (rate: number) => {
  try {
    if (Number.isFinite(rate) && rate > 0) localStorage.setItem(RATE_KEY, String(rate))
  } catch {
    /* ignore */
  }
}

export const convert = (usd: number, currency: Currency, rate: number) =>
  currency === 'CNY' ? usd * rate : usd

export const formatPrice = (
  usd: number,
  currency: Currency,
  rate: number,
  opts: { digits?: number; compact?: boolean } = {},
) => {
  const { digits = 0, compact = false } = opts
  const value = convert(usd, currency, rate)
  const symbol = currency === 'CNY' ? '¥' : '$'
  if (compact && Math.abs(value) >= 1000) {
    return `${symbol}${(value / 1000).toFixed(value >= 100_000 ? 0 : 1)}k`
  }
  return `${symbol}${value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`
}

export const useCurrency = () => {
  const [currency, setCurrencyState] = useState<Currency>(getCurrency)
  const [rate, setRateState] = useState<number>(getRate)

  const changeCurrency = (next: Currency) => {
    setCurrencyState(next)
    setCurrency(next)
  }

  const changeRate = (next: number) => {
    if (!Number.isFinite(next) || next <= 0) return
    setRateState(next)
    setRate(next)
  }

  return { currency, rate, setCurrency: changeCurrency, setRate: changeRate }
}

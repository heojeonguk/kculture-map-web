'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { placePhotoSrc } from '@/lib/placePhoto'

type Category = 'food' | 'cafe' | 'spot' | 'shopping' | 'activity'

interface Place {
  id: string
  name: string
  name_en?: string
  name_zh?: string
  name_ja?: string
  category: Category
  city: string
  district?: string
  neighborhood?: string
  photo_url?: string
  emoji?: string
  rating?: number
  address?: string
  hours?: string
  price_range?: string
  // DB에서 null로 오는 경우가 있다 (영업 상태 정보 없음)
  is_open?: boolean | null
  lat?: number
  lng?: number
}

interface PlaceDetailProps {
  place: Place
  locale: string
}

const categoryConfig: Record<Category, { bg: string; color: string }> = {
  food: { bg: 'bg-orange-50', color: 'text-orange-600' },
  cafe: { bg: 'bg-amber-50', color: 'text-amber-600' },
  spot: { bg: 'bg-blue-50', color: 'text-blue-600' },
  shopping: { bg: 'bg-pink-50', color: 'text-pink-600' },
  activity: { bg: 'bg-sky-50', color: 'text-sky-600' },
}

function getLocalName(place: Place, locale: string): string {
  if (locale === 'zh-CN' || locale === 'zh-TW') return place.name_zh ?? place.name
  if (locale === 'ja') return place.name_ja ?? place.name
  if (locale !== 'ko') return place.name_en ?? place.name
  return place.name
}

export default function PlaceDetail({ place, locale }: PlaceDetailProps) {
  const t = useTranslations('placeDetail')
  const tCategory = useTranslations('category')
  const tCommon = useTranslations('common')
  const router = useRouter()
  const config = categoryConfig[place.category] ?? categoryConfig.spot
  const displayName = getLocalName(place, locale)

  const [bookmarked, setBookmarked] = useState(false)
  const [bookmarkLoading, setBookmarkLoading] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    const init = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setUserId(user.id)
      const { data } = await supabase
        .from('place_bookmarks')
        .select('id')
        .eq('user_id', user.id)
        .eq('place_id', place.id)
        .single()
      if (data) setBookmarked(true)
    }
    init()
  }, [place.id])

  const handleBookmark = async () => {
    if (!userId) {
      alert(tCommon('loginRequired'))
      router.push(`/${locale}/auth/login`)
      return
    }
    if (bookmarkLoading) return
    setBookmarkLoading(true)
    const supabase = createClient()
    if (bookmarked) {
      await supabase.from('place_bookmarks').delete().eq('user_id', userId).eq('place_id', place.id)
      setBookmarked(false)
    } else {
      await supabase.from('place_bookmarks').insert({ user_id: userId, place_id: place.id })
      setBookmarked(true)
    }
    setBookmarkLoading(false)
  }

  const photoSrc = placePhotoSrc(place.photo_url)

  const googleMapsUrl = place.lat && place.lng
    ? `https://www.google.com/maps?q=${place.lat},${place.lng}`
    : `https://www.google.com/maps/search/${encodeURIComponent(place.name + ' ' + (place.address ?? ''))}`

  return (
    <div className="flex flex-col gap-4">
      {/* 뒤로가기 */}
      <Link
        href={`/${locale}/places`}
        className="text-sm text-gray-400 hover:text-sky-500 transition-colors flex items-center gap-1 w-fit"
      >
        ← {tCommon('back')}
      </Link>

      {/* 이미지 헤더 */}
      <div className={`relative w-full h-72 rounded-2xl overflow-hidden ${config.bg} flex items-center justify-center`}>
        {photoSrc ? (
          <img
            src={photoSrc}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <span className="text-8xl">{place.emoji ?? '📍'}</span>
        )}
        {/* 카테고리 배지 */}
        <div className="absolute top-4 left-4">
          <span className={`bg-white/90 backdrop-blur-sm text-xs font-semibold px-3 py-1.5 rounded-full border ${config.color}`}>
            {tCategory(place.category)}
          </span>
        </div>
        {/* 영업 상태 */}
        {/* is_open이 null/undefined면 배지를 숨긴다 (true일 때만 영업중, false일 때만 영업종료) */}
        {typeof place.is_open === 'boolean' && (
          <div className="absolute top-4 right-4">
            <span className={`text-xs font-semibold px-3 py-1.5 rounded-full ${
              place.is_open
                ? 'bg-green-100 text-green-700'
                : 'bg-red-100 text-red-600'
            }`}>
              {place.is_open ? t('open') : t('closed')}
            </span>
          </div>
        )}
      </div>

      {/* 기본 정보 */}
      <div className="bg-white border border-gray-100 rounded-2xl p-5">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{displayName}</h1>
            {place.name !== displayName && (
              <p className="text-sm text-gray-400 mt-0.5">{place.name}</p>
            )}
          </div>
          {place.rating && (
            <div className="flex flex-col items-center bg-amber-50 rounded-xl px-4 py-2 shrink-0">
              <span className="text-2xl font-bold text-amber-500">{place.rating.toFixed(1)}</span>
              <span className="text-xs text-amber-400">⭐⭐⭐⭐⭐</span>
            </div>
          )}
        </div>

        {/* 상세 정보 */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-start gap-3">
            <span className="text-base w-5 shrink-0 mt-0.5">📍</span>
            <div>
              <p className="text-sm text-gray-700">
                {place.city}
                {place.district && ` · ${place.district}`}
                {place.neighborhood && ` · ${place.neighborhood}`}
              </p>
              {place.address && (
                <p className="text-xs text-gray-400 mt-0.5">{place.address}</p>
              )}
            </div>
          </div>
          {place.hours && (
            <div className="flex items-start gap-3">
              <span className="text-base w-5 shrink-0 mt-0.5">🕐</span>
              <p className="text-sm text-gray-700">{place.hours}</p>
            </div>
          )}
          {place.price_range && (
            <div className="flex items-start gap-3">
              <span className="text-base w-5 shrink-0 mt-0.5">💰</span>
              <p className="text-sm text-gray-700">{place.price_range}</p>
            </div>
          )}
        </div>

        {/* 액션 버튼 */}
        <div className="flex gap-2 mt-5">
          <button
            onClick={handleBookmark}
            disabled={bookmarkLoading}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all ${
              bookmarked
                ? 'bg-sky-50 text-sky-600 border-sky-200 hover:bg-sky-100'
                : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
            }`}
          >
            {bookmarked ? '✅' : '🔖'} {bookmarked ? t('bookmarked') : t('bookmark')}
          </button>
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href)
              alert(tCommon('copied'))
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-gray-50 text-gray-500 border border-gray-200 hover:bg-gray-100 transition-all"
          >
            🔗 {t('share')}
          </button>
        </div>

        {/* 지도 버튼 */}
        <div className="flex gap-2 mt-3">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 bg-sky-500 text-white py-2.5 rounded-xl text-sm font-medium hover:bg-sky-600 transition-colors"
          >
            🗺 {t('googleMap')}
          </a>
          <a
            href={`https://map.naver.com/v5/search/${encodeURIComponent(place.name)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 bg-green-500 text-white py-2.5 rounded-xl text-sm font-medium hover:bg-green-600 transition-colors"
          >
            🗺 {t('naverMap')}
          </a>
        </div>
      </div>
    </div>
  )
}

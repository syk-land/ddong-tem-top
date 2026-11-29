<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '@/stores/game'
import { useI18n } from '@/lib/i18n'
import ComicImage from '@/ui/components/ComicImage.vue'
import { COMIC_OVERLAYS, comicKeyFromUrl } from '@/ui/comicOverlays'

const game = useGameStore()
const { lang } = useI18n()
const dialog = computed(() => game.dialog)

// 만화 오버레이 대상 이미지(realboss_intro 등)면 ComicImage 로 렌더해 말풍선을 가린다.
const isComicImage = computed(() => {
  const key = comicKeyFromUrl(dialog.value?.imageUrl)
  return !!key && !!COMIC_OVERLAYS[key]
})

// 진짜 보스 인트로 일러스트 여부 — 텍스트리스 일러스트 하단에 EN/KO 자막을 표시
const isRealBossIntro = computed(() =>
  !!dialog.value?.imageUrl && /\/images\/REALBOSS\/realboss_intro\.webp/.test(dialog.value.imageUrl),
)
const realBossCaption = computed(() =>
  lang.value === 'en'
    ? '“Finally, I have power. Shall I go slay those monsters?”'
    : '“드디어 힘을 얻었어. 저 몬스터들을 혼내주러 가볼까?”',
)

// NPC 카드 이미지는 텍스트리스 HD 픽셀아트로 통합되어 별도 -15% 크롭 불필요

function click(value: unknown) {
  game.resolveDialog(value)
}

// 오버레이(다른 곳) 클릭: 취소 버튼(value=false) 또는 마지막 버튼 value 로 닫음
function dismiss() {
  if (!dialog.value) return
  const cancelBtn = dialog.value.buttons.find((b) => b.value === false)
    ?? dialog.value.buttons[dialog.value.buttons.length - 1]
  game.resolveDialog(cancelBtn?.value ?? false)
}
</script>

<template>
  <Teleport to="body">
  <div
    v-if="dialog"
    class="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 px-4"
    @click.self="dismiss"
  >
    <div class="panel max-w-md w-full space-y-3" @click.stop>
      <!-- 만화 오버레이 이미지(COMIC 등): 말풍선 영어 오버레이 -->
      <div v-if="isComicImage && dialog.imageUrl" class="w-full max-h-[480px] flex justify-center">
        <ComicImage :src="dialog.imageUrl" />
      </div>
      <!-- 진짜 보스 인트로: 텍스트리스 일러스트 + 시네마틱 자막 -->
      <div v-else-if="isRealBossIntro && dialog.imageUrl" class="relative w-full max-h-[460px] flex justify-center overflow-hidden rounded-lg">
        <img :src="dialog.imageUrl" alt="" class="w-full max-h-[460px] object-contain rounded-lg" />
        <div class="absolute bottom-2 inset-x-2 rounded-md bg-black/75 backdrop-blur-sm border border-amber-300/35 px-3 py-2 text-center text-xs sm:text-sm font-semibold text-amber-100 shadow-lg">
          {{ realBossCaption }}
        </div>
      </div>
      <img v-else-if="dialog.imageUrl" :src="dialog.imageUrl" alt="" class="w-full max-h-[320px] object-contain rounded-lg mx-auto" />
      <h3 v-if="dialog.title" class="text-lg font-bold">{{ dialog.title }}</h3>
      <p class="text-sm text-gray-200 whitespace-pre-wrap leading-relaxed">{{ dialog.message }}</p>
      <div class="flex gap-2 justify-end">
        <button
          v-for="(b, i) in dialog.buttons"
          :key="i"
          :class="[
            'px-4 py-2 rounded text-sm',
            b.danger
              ? 'bg-status-burn text-black font-bold hover:opacity-80'
              : b.primary
              ? 'bg-log-skill text-black font-bold hover:opacity-80'
              : 'bg-slate-700 text-gray-300 hover:bg-slate-600',
          ]"
          @click="click(b.value)"
        >
          {{ b.label }}
        </button>
      </div>
    </div>
  </div>
  </Teleport>
</template>

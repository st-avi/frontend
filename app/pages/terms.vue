<script setup lang="ts">
useSeoMeta({ title: '使用條款 | Stavi' })

const updatedAt = '2026-12-03'

const sections = [
  {
    title: '一、適用範圍',
    paragraphs: [
      '歡迎使用 Stavi（以下稱「本站」）。當你瀏覽或使用本站的文章、工具與其他功能時，即表示你已閱讀並同意以下條款。若你不同意，請停止使用本站。',
    ],
  },
  {
    title: '二、內容授權',
    paragraphs: [
      '除另有標示外，本站由作者原創的內容，均以「創用 CC 姓名標示—非商業性—相同方式分享 4.0 國際」（CC BY-NC-SA 4.0）授權條款釋出。',
    ],
  },
  {
    title: '三、第三方內容',
    paragraphs: [
      '文章中引用的第三方內容（如他人的圖片、截圖、引文、商標、程式庫與外部資源）仍歸原權利人所有，不適用上述授權，請依其各自的授權或使用規範處理。',
    ],
  },
  {
    title: '四、工具使用',
    paragraphs: [
      '本站「工具」頁面提供的線上工具僅供一般參考與輔助用途。請自行確認輸出結果的正確性，並避免將其用於重大決策或處理不應外洩的機密資料。',
    ],
  },
  {
    title: '五、使用者行為',
    paragraphs: [
      '你同意不會以任何方式干擾本站運作，包括但不限於：大量自動化抓取造成伺服器負擔、未經書面同意將本站內容用於商業人工智慧(AI)模型訓練、嘗試未經授權存取後台或帳號、散布惡意程式，或從事違反法律的行為。',
    ],
  },
  {
    title: '六、免責聲明',
    paragraphs: [
      '本站內容皆為作者個人學習與經驗分享，不保證完整、正確或適用於特定情境，亦不構成任何專業建議。在法律允許的最大範圍內，因使用或無法使用本站內容與工具所造成的任何損失，本站不負賠償責任。',
      '本站可能包含連往外部網站的連結，這些網站的內容與隱私作法不受本站控制，本站亦不為其負責。',
    ],
  },
  {
    title: '七、服務變更與終止',
    paragraphs: ['本站得隨時修改、暫停或終止全部或部分內容與服務，恕不另行個別通知。'],
  },
  {
    title: '八、條款修改',
    paragraphs: [
      '本站可能不定期修訂本條款，修訂後的內容將公布於此頁面。你於修訂後繼續使用本站，即視為同意修訂後的條款。',
    ],
  },
  {
    title: '九、準據法',
    paragraphs: ['本條款以中華民國（臺灣）法律為準據法。'],
  },
]
</script>

<template>
  <div class="flex flex-1 justify-center py-8">
    <div class="w-full max-w-5xl space-y-8 px-4 sm:px-6 lg:px-8">
      <header class="space-y-2">
        <h1 class="text-3xl font-bold">使用條款</h1>
        <p class="text-muted text-sm">最後更新：{{ updatedAt }}</p>
      </header>

      <section class="space-y-3">
        <h2 class="text-xl font-semibold">{{ sections[0]!.title }}</h2>
        <p v-for="p in sections[0]!.paragraphs" :key="p" class="leading-7">{{ p }}</p>
      </section>

      <section class="space-y-3">
        <h2 class="text-xl font-semibold">{{ sections[1]!.title }}</h2>
        <p v-for="p in sections[1]!.paragraphs" :key="p" class="leading-7">{{ p }}</p>

        <UCard>
          <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
            <UIcon name="i-simple-icons-creativecommons" class="text-primary size-10 shrink-0" />
            <div class="space-y-1">
              <p class="font-semibold">CC BY-NC-SA 4.0</p>
              <p class="text-muted text-sm">
                <ULink
                  to="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hant"
                  target="_blank"
                  class="text-primary underline"
                >
                  查看授權條款摘要
                </ULink>
                ｜
                <ULink
                  to="https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.zh-hant"
                  target="_blank"
                  class="text-primary underline"
                >
                  完整法律條文
                </ULink>
              </p>
            </div>
          </div>
        </UCard>

        <p class="leading-7">在下列條件下，你可以自由地：</p>
        <ul class="list-disc space-y-2 pl-6 leading-7">
          <li><strong>分享</strong>：以任何媒介或格式重製及散布本站內容。</li>
          <li><strong>改作</strong>：重混、轉換或依本站內容創作。</li>
        </ul>

        <p class="leading-7">但你必須遵守：</p>
        <ul class="list-disc space-y-2 pl-6 leading-7">
          <li>
            <strong>姓名標示</strong>
            ：必須標示作者（Stavi）、提供原文連結與授權條款連結，並說明是否已修改內容。標示方式須合理，但不得暗示作者為你或你的使用方式背書。
          </li>
          <li>
            <strong>非商業性</strong
            >：不得將本站內容用於商業目的，包含販售、放入付費內容或產品、以營利為目的的廣告或內容農場等。
          </li>
          <li>
            <strong>相同方式分享</strong>：若你重混、轉換或依本站內容創作，必須以相同的 CC BY-NC-SA 4.0
            授權條款散布你的衍生作品。
          </li>
        </ul>

        <UAlert
          color="neutral"
          variant="subtle"
          icon="i-lucide-quote"
          title="標示範例"
          description="本文改編自 Stavi 的〈文章標題〉（文章網址），依 CC BY-NC-SA 4.0 授權；本文已進行修改。"
        />

        <p class="leading-7">
          若你希望取得上述授權範圍以外的使用許可（例如商業使用），請先透過下方聯絡方式取得作者書面同意。
        </p>
      </section>

      <section v-for="s in sections.slice(2)" :key="s.title" class="space-y-3">
        <h2 class="text-xl font-semibold">{{ s.title }}</h2>
        <p v-for="p in s.paragraphs" :key="p" class="leading-7">{{ p }}</p>
      </section>

      <section class="space-y-3">
        <h2 class="text-xl font-semibold">十、聯絡方式</h2>
        <p class="leading-7">
          若對本條款或授權有任何疑問，歡迎來信
          <ULink to="mailto:support@stavi.tw" class="text-primary underline">support@stavi.tw</ULink>
          與我們聯繫。
        </p>
      </section>
    </div>
  </div>
</template>

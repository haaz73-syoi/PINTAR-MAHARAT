/*
 * The few words that would not be true on Twilax: who keeps the progress, and an azan that this edition
 * does not sound. Everything else is said as in src/i18n. semakan: belum (the Arabic too).
 */
import i18n from '../../src/i18n'

const WORDS = {
  ms: {
    settings: {
      section: { account: 'Kemajuan anda' },
      account: { saved: 'Disimpan sendiri di Twilax' },
      kept: {
        deviceList: 'Kualiti gambar dan kawasan waktu solat.',
        cloud: 'Disimpan oleh Twilax',
        cloudList: 'Watak, kemajuan permainan dan tetapan. Jika anda log masuk ke Twilax, ia mengikut akaun Twilax anda.',
      },
    },
    solat: { ask: { title: 'Waktu solat di tempat anda', body: 'Apabila masuk waktu solat di tempat anda, permainan memberitahu anda dan berhenti seketika.' } },
    twilax: { rosak: 'Simpanan lama tidak dapat dibaca, jadi pengembaraan itu bermula semula.', gagal: 'Kemajuan tidak dapat disimpan sekarang. Teruskan bermain; permainan akan cuba lagi.' },
  },
  en: {
    settings: {
      section: { account: 'Your progress' },
      account: { saved: 'Saved by itself on Twilax' },
      kept: {
        deviceList: 'The picture quality and the area for prayer times.',
        cloud: 'Kept by Twilax',
        cloudList: 'Characters, game progress and settings. If you are signed in to Twilax, they follow your Twilax account.',
      },
    },
    solat: { ask: { title: 'Prayer times where you are', body: 'When a prayer comes in where you are, the game tells you and pauses for a while.' } },
    twilax: { rosak: 'An old save could not be read, so that journey begins anew.', gagal: 'Progress cannot be saved right now. Play on; the game will try again.' },
  },
  ar: {
    settings: {
      section: { account: 'تقدّمك' },
      account: { saved: 'يُحفَظ تلقائيًّا في Twilax' },
      kept: {
        deviceList: 'جودة الصورة ومنطقة أوقات الصلاة.',
        cloud: 'يحفظه Twilax',
        cloudList: 'الشخصيات والتقدّم في اللعبة والإعدادات. إذا سجّلت الدخول إلى Twilax فإنها تتبع حسابك هناك.',
      },
    },
    solat: { ask: { title: 'مواقيت الصلاة في مكانك', body: 'عند دخول وقت الصلاة في مكانك تنبّهك اللعبة وتتوقف قليلًا.' } },
    twilax: { rosak: 'تعذّرت قراءة حفظ قديم، فتبدأ تلك الرحلة من جديد.', gagal: 'يتعذّر حفظ التقدّم الآن. واصل اللعب، وستحاول اللعبة مرة أخرى.' },
  },
}

for (const [language, words] of Object.entries(WORDS)) i18n.addResourceBundle(language, 'translation', words, true, true)

import type { ChartType, PresentationFile, Slide, SlideObject, TableStyle } from './presentation-types'
import type { ShapeIcon } from './shape-options'
import { listChartAnimations } from './chart-animation'

type TemplateObject = Omit<SlideObject, 'id'>
type PresentationTemplate = {
  id: string
  description: string
  presentation: PresentationFile
}

function text(value: string, x: number, y: number, width: number, height: number, fontSize: number, color: string): TemplateObject {
  return { kind: 'text', x, y, width, height, text: value, color, background: 'transparent', fontSize, animation: 'text-progressive' }
}

function shape(value: string, x: number, y: number, width: number, height: number, background: string, color: string): TemplateObject {
  return { kind: 'shape', x, y, width, height, text: value, color, background, fontSize: 24, animation: 'shape-pop' }
}

function symbol(iconName: ShapeIcon, x: number, y: number, size: number, color: string): TemplateObject {
  return { kind: 'shape', shapeType: 'icon', iconName, x, y, width: size, height: size, text: '', color, background: 'transparent', fontSize: 24, animation: 'none' }
}

function chart(title: string, type: ChartType, values: string, x: number, y: number, width: number, height: number, color: string): TemplateObject {
  return { kind: 'chart', title, chartType: type, text: values, x, y, width, height, color, background: '#ffffff', fontSize: 18, animation: listChartAnimations(type)[0]?.id ?? 'none', titleFontSize: 20 }
}

function table(title: string, values: string, x: number, y: number, width: number, height: number, style: TableStyle, color: string): TemplateObject {
  return { kind: 'table', title, tableStyle: style, text: values, x, y, width, height, color, background: '#ffffff', fontSize: 18, animation: 'table-rows', titleFontSize: 20, titleColor: color }
}

function slide(id: string, title: string, background: string, objects: TemplateObject[], notes: string): Slide {
  return {
    id, title, background, notes, transition: 'fade',
    objects: objects.map((object, index) => ({ ...object, id: `${id}-object-${index + 1}` })),
  }
}

export const presentationTemplates: PresentationTemplate[] = [
  {
    id: 'strategy',
    description: 'Kurumsal hedefler, öncelikler ve örnek performans grafiği.',
    presentation: {
      version: 1,
      name: 'Kurumsal Strateji',
      slides: [
        slide('strategy-cover', 'Kapak', '#142747', [
          shape('', 95, 116, 22, 380, '#5e9dff', '#5e9dff'),
          text('KURUMSAL SUNUM', 145, 130, 800, 42, 18, '#b8cff2'),
          text('Birlikte daha\nileri', 145, 200, 820, 245, 56, '#ffffff'),
          text('Strateji, öncelikler ve ölçülebilir hedefler', 150, 465, 900, 60, 25, '#c5d5ed'),
          text('Örnek sunum  |  2026', 150, 610, 700, 45, 18, '#b8cff2'),
        ], 'Şirketinizi ve sunumun amacını tanıtın.'),
        slide('strategy-goals', 'Öncelikler', '#f4f7fc', [
          text('Bu yılın öncelikleri', 90, 62, 1000, 90, 42, '#142747'),
          text('Net hedefler, güçlü ekipler ve sürdürülebilir büyüme', 92, 155, 1000, 55, 23, '#566b88'),
          shape('01\nMüşteri deneyimi', 90, 235, 335, 225, '#dce9ff', '#142747'),
          shape('02\nVerimli süreçler', 470, 235, 335, 225, '#e1f3f0', '#174a43'),
          shape('03\nSürdürülebilir büyüme', 850, 235, 335, 225, '#fbeadd', '#784322'),
          symbol('users', 112, 253, 48, '#426edb'),
          symbol('check', 492, 253, 48, '#238579'),
          symbol('chart', 872, 253, 48, '#b36a3c'),
          text('Hedefleri kuruluşunuza göre düzenleyin.', 95, 530, 900, 50, 20, '#566b88'),
        ], 'Her öncelik için bir sonraki adımı paylaşın.'),
        slide('strategy-results', 'Performans', '#ffffff', [
          text('Örnek performans', 90, 60, 1000, 90, 42, '#142747'),
          text('Çeyrekler boyunca ilerleme', 92, 152, 900, 55, 22, '#566b88'),
          { kind: 'chart', x: 90, y: 205, width: 790, height: 390, title: 'Hedefe ulaşma (%)', chartType: 'column', text: '1. Çeyrek:42;2. Çeyrek:58;3. Çeyrek:72;4. Çeyrek:86', color: '#426edb', background: '#f7f9fd', fontSize: 18, animation: 'chart-rise-sequence' },
          shape('86%\nYıl sonu hedefi', 915, 245, 270, 245, '#e3edff', '#142747'),
          text('Veriler örnektir.', 95, 622, 600, 40, 16, '#6d7f97'),
        ], 'Grafik verilerini kendi sonuçlarınızla değiştirin.'),
      ],
    },
  },
  {
    id: 'education',
    description: 'Ders açılışı, öğrenme hedefleri ve özet tablosu.',
    presentation: {
      version: 1,
      name: 'Eğitim ve Ders',
      slides: [
        slide('education-cover', 'Kapak', '#f3f6ed', [
          shape('ÖĞREN\nKEŞFET\nUYGULA', 890, 120, 285, 365, '#d5e9d6', '#285b45'),
          text('EĞİTİM SUNUMU', 100, 120, 700, 45, 18, '#397a5a'),
          text('Birlikte\nöğrenelim', 100, 205, 780, 230, 54, '#213d32'),
          text('Konu başlığınızı ve eğitmeninizi buraya yazın.', 104, 455, 710, 64, 24, '#56776a'),
          text('Ders notları  |  Örnek içerik', 105, 605, 700, 45, 18, '#56776a'),
        ], 'Katılımcıları karşılayın ve dersi tanıtın.'),
        slide('education-goals', 'Öğrenme hedefleri', '#ffffff', [
          text('Bu derste neler öğreneceğiz?', 95, 65, 1080, 90, 40, '#213d32'),
          shape('1\nTemel kavramları tanımak', 95, 195, 335, 250, '#e2f1e4', '#285b45'),
          shape('2\nÖrnekleri incelemek', 472, 195, 335, 250, '#fff1d9', '#75552c'),
          shape('3\nBirlikte uygulamak', 850, 195, 335, 250, '#e6ecff', '#3a4e85'),
          symbol('book', 118, 213, 48, '#397a5a'),
          symbol('lightbulb', 495, 213, 48, '#a4763d'),
          symbol('check', 873, 213, 48, '#536ba6'),
          text('Her hedefi dersinizin içeriğine göre değiştirebilirsiniz.', 100, 520, 1050, 48, 21, '#56776a'),
        ], 'Öğrenme hedeflerini katılımcılarla paylaşın.'),
        slide('education-summary', 'Ders özeti', '#f3f6ed', [
          text('Konuları özetleyelim', 95, 65, 1050, 90, 42, '#213d32'),
          text('Örnek ders planı', 98, 155, 850, 55, 22, '#56776a'),
          { kind: 'table', x: 100, y: 220, width: 1050, height: 300, title: 'Ders akışı', tableStyle: 'striped', text: 'Bölüm|İçerik|Süre\nGiriş|Kavramları tanıyalım|10 dk\nUygulama|Birlikte örnek çözelim|20 dk\nÖzet|Soruları değerlendirelim|10 dk', color: '#213d32', background: '#ffffff', fontSize: 18, animation: 'table-rows', titleColor: '#285b45' },
          text('İpucu: Tabloyu seçip “Verileri düzenle” ile kendi planınızı ekleyin.', 100, 570, 1080, 40, 18, '#56776a'),
        ], 'Kapanışta temel noktaları ve soruları değerlendirin.'),
      ],
    },
  },
  {
    id: 'product',
    description: 'Ürün tanıtımı, değer önerisi ve örnek yol haritası.',
    presentation: {
      version: 1,
      name: 'Ürün Tanıtımı',
      slides: [
        slide('product-cover', 'Kapak', '#211a42', [
          text('ÜRÜN TANITIMI', 95, 120, 700, 42, 18, '#c8b7ff'),
          text('Fikrinizden\netkiye', 95, 195, 790, 240, 56, '#ffffff'),
          text('Ürününüzü ve sağladığı değeri anlatın.', 100, 455, 850, 60, 24, '#d8d0f0'),
          shape('', 940, 145, 235, 235, '#7661ce', '#ffffff'),
          symbol('star', 987, 192, 140, '#ffffff'),
          text('Örnek sunum  |  2026', 100, 615, 700, 45, 18, '#c8b7ff'),
        ], 'Ürününüzü ve çözdüğü temel problemi tanıtın.'),
        slide('product-benefits', 'Değer önerisi', '#faf8ff', [
          text('Neden bu ürün?', 95, 65, 1000, 90, 42, '#211a42'),
          text('Kullanıcılar için üç temel fayda', 98, 155, 960, 55, 22, '#6d6387'),
          shape('DAHA KOLAY\nSade bir deneyim', 95, 235, 335, 230, '#ece6ff', '#493885'),
          shape('DAHA HIZLI\nZaman kazandırır', 473, 235, 335, 230, '#ffe8e8', '#8e4a5b'),
          shape('DAHA AKILLI\nKararları destekler', 850, 235, 335, 230, '#dff4ef', '#316e63'),
          symbol('check', 118, 255, 48, '#7661ce'),
          symbol('rocket', 496, 255, 48, '#bc6e81'),
          symbol('lightbulb', 873, 255, 48, '#4d947f'),
          text('Bu alanları ürününüzün gerçek faydalarıyla doldurun.', 100, 535, 1050, 42, 20, '#6d6387'),
        ], 'Faydaları hedef kitlenin ihtiyaçlarıyla ilişkilendirin.'),
        slide('product-roadmap', 'Yol haritası', '#ffffff', [
          text('Ürün yol haritası', 95, 65, 1050, 90, 42, '#211a42'),
          text('Örnek geliştirme aşamaları', 98, 155, 900, 55, 22, '#6d6387'),
          { kind: 'table', x: 100, y: 220, width: 1050, height: 300, title: 'Planlanan çalışmalar', tableStyle: 'striped', text: 'Aşama|Odak|Durum\nKeşif|İhtiyaçları doğrula|Tamamlandı\nGeliştirme|İlk sürümü hazırla|Devam ediyor\nLansman|Geri bildirim topla|Planlandı', color: '#211a42', background: '#ffffff', fontSize: 18, animation: 'table-rows', titleColor: '#493885' },
          text('Tüm tarihler ve durumlar örnektir.', 100, 570, 850, 40, 18, '#6d6387'),
        ], 'Aşamaları ve beklenen çıktıları ekibinizle gözden geçirin.'),
      ],
    },
  },
  {
    id: 'portfolio',
    description: 'Editoryal yerleşimler, proje hikâyesi ve kişisel portfolyo.',
    presentation: {
      version: 1,
      name: 'Yaratıcı Portfolyo',
      slides: [
        slide('portfolio-cover', 'Kapak', '#f5eee4', [
          shape('', 810, 0, 470, 720, '#bd523e', '#bd523e'),
          { ...shape('', 875, 115, 310, 415, '#edb9a2', '#edb9a2'), shapeType: 'ellipse' },
          text('PORTFOLYO  /  SEÇKİ', 90, 75, 640, 45, 18, '#93503f'),
          text('Fikirden\nhikâyeye.', 90, 190, 700, 200, 64, '#262626'),
          text('Tasarım, düşünce ve seçilmiş çalışmalar', 95, 430, 620, 60, 23, '#635b54'),
          text('İSİM SOYİSİM     •     ÖRNEK SUNUM', 95, 610, 700, 40, 16, '#795e54'),
          text('01\n—\nSEÇİLİ\nİŞLER', 910, 185, 245, 255, 34, '#743a30'),
          symbol('star', 1080, 545, 65, '#f7d8c8'),
        ], 'Kendinizi ve çalışma alanınızı tanıtın.'),
        slide('portfolio-about', 'Yaklaşım', '#252b2a', [
          text('01  /  YAKLAŞIM', 90, 70, 600, 45, 18, '#eab89e'),
          text('İyi fikirler,\ninsanlarla başlar.', 90, 145, 710, 175, 48, '#ffffff'),
          text('Her projeye araştırma, merak ve açık bir soruyla yaklaşırım.', 95, 365, 625, 115, 25, '#d7dfd8'),
          shape('', 835, 120, 335, 430, '#d6a27f', '#d6a27f'),
          text('ARAŞTIR\nTASARLA\nGELİŞTİR', 875, 205, 260, 235, 27, '#362a26'),
          text('Bu metinleri kendi yaklaşımınızla değiştirin.', 95, 590, 720, 45, 17, '#aebbb2'),
        ], 'Çalışma yaklaşımınızı kısa bir hikâyeyle anlatın.'),
        slide('portfolio-case', 'Proje incelemesi', '#fffaf4', [
          shape('', 70, 100, 565, 440, '#e5c4ad', '#e5c4ad'),
          shape('', 115, 145, 475, 350, '#bc6d55', '#bc6d55'),
          text('PROJE\nGÖRSELİ\nYERİ', 180, 215, 350, 190, 34, '#fffaf4'),
          text('02  /  ÖRNEK PROJE', 690, 90, 470, 45, 18, '#a45b48'),
          text('Bir deneyimi\nsadeleştirmek', 690, 145, 500, 140, 42, '#292b29'),
          text('SORU', 695, 325, 450, 35, 16, '#a45b48'),
          text('Karmaşık bir süreci daha anlaşılır kılmak.', 695, 365, 465, 90, 23, '#514f4a'),
          text('ROL  /  ARAŞTIRMA + TASARIM', 695, 520, 465, 50, 16, '#8a756a'),
          text('Örnek çalışma • İçeriği kendi projenizle değiştirin.', 75, 615, 1050, 40, 16, '#8a756a'),
        ], 'Bağlamı, görevinizi ve projenin sonucunu anlatın.'),
        slide('portfolio-process', 'Çalışma süreci', '#e9dbcf', [
          text('03  /  SÜREÇ', 90, 65, 900, 45, 18, '#985443'),
          text('Düşünceden uygulamaya', 90, 125, 1030, 75, 42, '#292b29'),
          shape('01', 90, 260, 105, 105, '#bb5c46', '#ffffff'),
          shape('02', 90, 405, 105, 105, '#d39276', '#ffffff'),
          shape('03', 90, 550, 105, 105, '#6b796b', '#ffffff'),
          text('KEŞİF', 245, 255, 300, 45, 23, '#292b29'),
          text('İhtiyaçları ve bağlamı anla.', 245, 300, 720, 45, 20, '#635b54'),
          text('TASARIM', 245, 400, 300, 45, 23, '#292b29'),
          text('Alternatifleri geliştir ve test et.', 245, 445, 720, 45, 20, '#635b54'),
          text('UYGULAMA', 245, 545, 300, 45, 23, '#292b29'),
          text('Sonucu paylaş, öğren ve iyileştir.', 245, 590, 720, 45, 20, '#635b54'),
        ], 'Her aşamada kullandığınız yöntemleri açıklayın.'),
      ],
    },
  },
  {
    id: 'analytics',
    description: 'Koyu gösterge paneli, metrikler ve örnek veri görselleştirmeleri.',
    presentation: {
      version: 1,
      name: 'Veri ve Analitik',
      slides: [
        slide('analytics-cover', 'Kapak', '#101d2d', [
          shape('', 765, 90, 425, 520, '#1b3245', '#1b3245'),
          shape('', 815, 435, 65, 105, '#3dc9b0', '#3dc9b0'),
          shape('', 915, 355, 65, 185, '#61dfce', '#61dfce'),
          shape('', 1015, 245, 65, 295, '#9de9d9', '#9de9d9'),
          shape('', 1115, 160, 35, 380, '#f4c968', '#f4c968'),
          text('VERİ RAPORU   /   ÖRNEK', 90, 90, 600, 45, 18, '#70ddc9'),
          text('Veriden\nkarara', 90, 180, 650, 200, 64, '#ffffff'),
          text('Metrikler, eğilimler ve sonraki adımlar', 95, 430, 630, 60, 23, '#b7cbd4'),
          text('DÖNEMSEL DEĞERLENDİRME', 95, 610, 620, 40, 16, '#8ca7b4'),
          symbol('chart', 660, 530, 70, '#70ddc9'),
        ], 'Raporun kapsamını ve incelenen dönemi açıklayın.'),
        slide('analytics-dashboard', 'Gösterge paneli', '#ecf2f3', [
          text('Bir bakışta performans', 80, 55, 950, 75, 42, '#102c37'),
          text('Aşağıdaki rakamlar yalnızca örnektir.', 82, 135, 900, 40, 19, '#617b83'),
          shape('', 80, 220, 335, 240, '#ffffff', '#ffffff'),
          shape('', 470, 220, 335, 240, '#ffffff', '#ffffff'),
          shape('', 860, 220, 335, 240, '#ffffff', '#ffffff'),
          text('TOPLAM ERİŞİM', 110, 250, 270, 40, 16, '#607d84'),
          text('128K', 110, 300, 265, 85, 52, '#145d61'),
          text('Örnek: +12%', 110, 390, 260, 40, 18, '#258a7c'),
          text('ETKİLEŞİM', 500, 250, 270, 40, 16, '#607d84'),
          text('8,4%', 500, 300, 265, 85, 52, '#145d61'),
          text('Örnek: +2 puan', 500, 390, 260, 40, 18, '#258a7c'),
          text('DÖNÜŞÜM', 890, 250, 270, 40, 16, '#607d84'),
          text('2,1K', 890, 300, 265, 85, 52, '#145d61'),
          text('Örnek: +6%', 890, 390, 260, 40, 18, '#258a7c'),
          text('Metrikleri kendi göstergelerinizle değiştirin.', 85, 550, 900, 45, 20, '#617b83'),
        ], 'Üç temel göstergeyi ve değişimlerini açıklayın.'),
        slide('analytics-trend', 'Eğilimler', '#f5f8f8', [
          text('Eğilimi takip edin', 80, 55, 950, 75, 42, '#102c37'),
          text('Örnek aylık performans', 83, 135, 750, 40, 20, '#617b83'),
          chart('Aylık gelişim', 'area', 'Oca:25;Şub:37;Mar:34;Nis:52;May:61;Haz:76', 80, 210, 760, 380, '#168e86'),
          shape('', 875, 210, 320, 380, '#d9eeea', '#d9eeea'),
          text('ÖNE ÇIKAN', 905, 245, 250, 40, 16, '#258a7c'),
          text('Düzenli\nartış', 905, 300, 255, 120, 38, '#145d61'),
          text('Grafiği seçerek örnek değerleri düzenleyin.', 905, 440, 250, 90, 19, '#406d6b'),
          text('Veriler örnektir.', 85, 625, 500, 35, 16, '#617b83'),
        ], 'Eğilimi etkileyen olayları ve varsayımları paylaşın.'),
        slide('analytics-mix', 'Dağılım', '#142633', [
          text('Kaynakların dağılımı', 80, 60, 900, 75, 42, '#ffffff'),
          text('Kanalların toplam içindeki örnek payı', 83, 140, 800, 40, 20, '#a9c5c6'),
          chart('Örnek kanal dağılımı', 'donut', 'Organik:42;Doğrudan:28;Sosyal:18;Diğer:12', 80, 220, 730, 390, '#25a994'),
          text('01  /  GÖZLEM', 875, 250, 300, 40, 16, '#71d7c3'),
          text('En güçlü kanalınızı belirleyin.', 875, 300, 300, 110, 27, '#ffffff'),
          text('02  /  AKSİYON', 875, 445, 300, 40, 16, '#71d7c3'),
          text('Sonraki deneyi planlayın.', 875, 495, 300, 85, 25, '#d6e5e3'),
        ], 'Dağılımı yorumlayın ve bir takip aksiyonu belirleyin.'),
      ],
    },
  },
  {
    id: 'nature',
    description: 'Doğal renkler, etki hedefleri ve sürdürülebilirlik yolculuğu.',
    presentation: {
      version: 1,
      name: 'Doğa ve Sürdürülebilirlik',
      slides: [
        slide('nature-cover', 'Kapak', '#183e34', [
          shape('', 770, 0, 510, 720, '#c5d8aa', '#c5d8aa'),
          { ...shape('', 850, 100, 270, 450, '#668e6c', '#668e6c'), shapeType: 'ellipse' },
          { ...shape('', 1020, 245, 160, 300, '#3c6b53', '#3c6b53'), shapeType: 'ellipse' },
          text('ETKİ  /  GELECEK  /  BİRLİKTE', 90, 90, 650, 45, 17, '#b9d3b1'),
          text('Daha iyi\nbir gelecek', 90, 185, 650, 200, 60, '#ffffff'),
          text('Sürdürülebilir adımları görünür kılın.', 95, 435, 620, 65, 24, '#d5e6d1'),
          text('ÖRNEK ETKİ SUNUMU', 95, 610, 600, 40, 16, '#b9d3b1'),
          symbol('leaf', 885, 235, 145, '#f1f8e9'),
        ], 'Çevresel ya da sosyal etki vizyonunuzu tanıtın.'),
        slide('nature-pillars', 'Etki alanları', '#f4f3e8', [
          text('Neye odaklanıyoruz?', 85, 65, 1000, 75, 42, '#193f34'),
          text('Üç etki alanı ve örnek öncelikler', 88, 145, 900, 45, 20, '#6a806c'),
          shape('', 85, 230, 315, 310, '#dbe6ca', '#dbe6ca'),
          shape('', 480, 230, 315, 310, '#e8d9ba', '#e8d9ba'),
          shape('', 875, 230, 315, 310, '#c7ded5', '#c7ded5'),
          text('01', 115, 255, 220, 80, 42, '#3d7050'),
          text('Kaynaklar', 115, 345, 245, 50, 27, '#193f34'),
          text('Verimliliği artır,\nisrafı azalt.', 115, 410, 245, 80, 20, '#4b6a53'),
          text('02', 510, 255, 220, 80, 42, '#98784f'),
          text('İnsan', 510, 345, 245, 50, 27, '#453a2b'),
          text('Katılımı güçlendir,\nbirlikte öğren.', 510, 410, 245, 80, 20, '#6c5a40'),
          text('03', 905, 255, 220, 80, 42, '#397a68'),
          text('Ekosistem', 905, 345, 245, 50, 27, '#193f34'),
          text('Uzun vadeli etkiyi\nbirlikte büyüt.', 905, 410, 245, 80, 20, '#4b6a53'),
          symbol('leaf', 330, 260, 45, '#3d7050'),
          symbol('users', 725, 260, 45, '#98784f'),
          symbol('globe', 1120, 260, 45, '#397a68'),
        ], 'Her alan için gerçek hedeflerinizi ekleyin.'),
        slide('nature-progress', 'İlerleme', '#ffffff', [
          text('İlerlemeyi ölçüyoruz', 85, 65, 1000, 75, 42, '#193f34'),
          text('Hedeflere göre örnek ilerleme yüzdeleri', 88, 145, 950, 45, 20, '#6a806c'),
          chart('Örnek hedef ilerlemesi (%)', 'bar', 'Enerji:68;Su:52;Atık:76;Katılım:61', 85, 225, 765, 365, '#4d9472'),
          shape('', 885, 225, 305, 365, '#e7f0dc', '#e7f0dc'),
          text('HER ADIM\nÖNEMLİ', 915, 295, 245, 125, 32, '#285940'),
          text('Veriler temsilidir; kendi ölçümlerinizi ekleyin.', 915, 440, 245, 90, 18, '#58765c'),
        ], 'Her hedefin ölçüm yöntemini ve dönemini belirtin.'),
        slide('nature-actions', 'Sonraki adımlar', '#d9e7d0', [
          text('Bugünden yarına', 85, 65, 1000, 75, 42, '#193f34'),
          text('Örnek aksiyon planı', 88, 145, 900, 45, 20, '#607b63'),
          table('Birlikte atılacak adımlar', 'Adım|Sorumlu|Zaman\nMevcut durumu ölç|Proje ekibi|1. ay\nHedefleri belirle|Çalışma grubu|2. ay\nSonuçları paylaş|Tüm ekip|3. ay', 85, 230, 1100, 300, 'minimal', '#285940'),
          text('Küçük adımlar kalıcı değişimlere dönüşebilir.', 90, 570, 1000, 50, 23, '#416a4b'),
        ], 'Sorumluları ve gerçek takvimi birlikte netleştirin.'),
      ],
    },
  },
  {
    id: 'research',
    description: 'Akademik anlatım, yöntem şeması ve örnek bulgu tablosu.',
    presentation: {
      version: 1,
      name: 'Akademik Araştırma',
      slides: [
        slide('research-cover', 'Kapak', '#f1eee5', [
          shape('', 0, 0, 300, 720, '#283d5a', '#283d5a'),
          shape('', 335, 115, 12, 380, '#c6a561', '#c6a561'),
          text('ARAŞTIRMA\nSUNUMU', 55, 95, 200, 110, 25, '#f0d9a2'),
          symbol('book', 80, 285, 125, '#e3c484'),
          text('01  /  ARAŞTIRMA', 390, 95, 740, 40, 17, '#8d7447'),
          text('Sorudan\nbulguya', 390, 175, 760, 200, 60, '#263a55'),
          text('Araştırma başlığınızı ve kapsamınızı buraya ekleyin.', 395, 425, 720, 75, 24, '#5e6975'),
          text('YAZAR  /  KURUM  /  TARİH', 395, 605, 700, 40, 16, '#8d7447'),
        ], 'Araştırma konusunu, yazarı ve kurumu belirtin.'),
        slide('research-question', 'Araştırma sorusu', '#ffffff', [
          text('ARAŞTIRMA ÇERÇEVESİ', 85, 65, 900, 40, 17, '#9b7d43'),
          text('Hangi soruya yanıt arıyoruz?', 85, 120, 1080, 75, 40, '#263a55'),
          shape('', 85, 225, 690, 315, '#e8edf2', '#e8edf2'),
          text('ARAŞTIRMA SORUSU', 120, 255, 590, 40, 17, '#53718b'),
          text('Çalışmanızın temel sorusunu bu alana yazın.', 120, 315, 585, 130, 32, '#263a55'),
          text('01  /  AMAÇ', 830, 230, 330, 40, 17, '#9b7d43'),
          text('Neyi anlamak istiyoruz?', 830, 280, 330, 75, 23, '#354f67'),
          text('02  /  KAPSAM', 830, 390, 330, 40, 17, '#9b7d43'),
          text('Hangi grup veya bağlam inceleniyor?', 830, 440, 330, 95, 23, '#354f67'),
        ], 'Sorunun neden önemli olduğunu ve kapsamını açıklayın.'),
        slide('research-method', 'Yöntem', '#283d5a', [
          text('YÖNTEM', 85, 60, 900, 40, 17, '#e2c482'),
          text('Araştırma nasıl ilerledi?', 85, 115, 1040, 75, 42, '#ffffff'),
          shape('', 100, 345, 1050, 8, '#d8b568', '#d8b568'),
          { ...shape('01', 110, 270, 135, 135, '#e3c484', '#263a55'), shapeType: 'ellipse' },
          { ...shape('02', 420, 270, 135, 135, '#e3c484', '#263a55'), shapeType: 'ellipse' },
          { ...shape('03', 730, 270, 135, 135, '#e3c484', '#263a55'), shapeType: 'ellipse' },
          { ...shape('04', 1040, 270, 135, 135, '#e3c484', '#263a55'), shapeType: 'ellipse' },
          text('TASARIM', 110, 445, 225, 40, 19, '#ffffff'),
          text('Örneklem ve\nsoru belirleme', 110, 490, 225, 80, 18, '#c9d6e4'),
          text('VERİ', 420, 445, 225, 40, 19, '#ffffff'),
          text('Bilgi toplama\nve düzenleme', 420, 490, 225, 80, 18, '#c9d6e4'),
          text('ANALİZ', 730, 445, 225, 40, 19, '#ffffff'),
          text('Bulguları\nkarşılaştırma', 730, 490, 225, 80, 18, '#c9d6e4'),
          text('YORUM', 1040, 445, 210, 40, 19, '#ffffff'),
          text('Sonuçları\ndeğerlendirme', 1040, 490, 210, 80, 18, '#c9d6e4'),
        ], 'Yöntemi araştırmanızın gerçek adımlarıyla değiştirin.'),
        slide('research-findings', 'Bulgular', '#f8f7f2', [
          text('BULGULAR', 85, 65, 900, 40, 17, '#9b7d43'),
          text('Örnek sonuç özeti', 85, 120, 1050, 75, 42, '#263a55'),
          table('Temsili bulgular', 'Tema|Gözlem|Değerlendirme\nTema A|Örnek bulgu|İncelenmeli\nTema B|Örnek bulgu|Destekleniyor\nTema C|Örnek bulgu|Takip edilmeli', 85, 225, 1100, 295, 'bordered', '#263a55'),
          text('Bu tablo örnektir; gerçek bulgularınızı ve kaynaklarınızı ekleyin.', 90, 575, 1050, 45, 19, '#687784'),
        ], 'Bulguların sınırlılıklarını ve kaynaklarını belirtin.'),
      ],
    },
  },
  {
    id: 'event',
    description: 'Canlı renkli konferans kapağı, program ve konuşmacı yerleşimleri.',
    presentation: {
      version: 1,
      name: 'Etkinlik ve Konferans',
      slides: [
        slide('event-cover', 'Kapak', '#4b2a82', [
          shape('', 765, 70, 430, 555, '#f1b85f', '#f1b85f'),
          shape('', 830, 125, 300, 420, '#ef765f', '#ef765f'),
          text('ETKİNLİK  /  ÖRNEK PROGRAM', 90, 85, 620, 45, 17, '#e3d3ff'),
          text('Bir araya\ngeldiğimizde', 90, 175, 675, 200, 57, '#ffffff'),
          text('Fikirler, insanlar ve yeni olasılıklar.', 95, 425, 640, 60, 24, '#e7ddf4'),
          text('TARİH  •  MEKÂN  •  KATILIM', 95, 605, 620, 40, 16, '#d0bff0'),
          text('BİRLİKTE\nÜRETELİM', 870, 240, 240, 150, 31, '#542b56'),
          symbol('calendar', 1065, 505, 65, '#542b56'),
        ], 'Etkinliğin adını, tarihini ve mekânını güncelleyin.'),
        slide('event-agenda', 'Program', '#fff9ee', [
          text('GÜNÜN AKIŞI', 85, 55, 900, 40, 17, '#bd5b47'),
          text('Birlikte neler yapacağız?', 85, 110, 1080, 75, 42, '#3e2d4d'),
          shape('', 85, 215, 1095, 92, '#f5d9c6', '#f5d9c6'),
          shape('', 85, 325, 1095, 92, '#e8dbf3', '#e8dbf3'),
          shape('', 85, 435, 1095, 92, '#fae8ae', '#fae8ae'),
          text('09.30', 115, 230, 160, 60, 27, '#8c4a3e'),
          text('Açılış ve tanışma', 310, 230, 650, 60, 25, '#3e2d4d'),
          text('11.00', 115, 340, 160, 60, 27, '#67438a'),
          text('İlham konuşmaları', 310, 340, 650, 60, 25, '#3e2d4d'),
          text('14.00', 115, 450, 160, 60, 27, '#8d6a2d'),
          text('Birlikte üretim atölyesi', 310, 450, 700, 60, 25, '#3e2d4d'),
          text('Saatler ve etkinlikler örnektir.', 90, 590, 800, 40, 18, '#897888'),
        ], 'Programı etkinliğinizin gerçek saatlerine göre düzenleyin.'),
        slide('event-people', 'Konuşmacılar', '#f4e3ed', [
          text('SAHNEDE KİMLER VAR?', 85, 60, 950, 40, 17, '#a15173'),
          text('Farklı bakış açıları', 85, 115, 1050, 75, 42, '#452e4c'),
          shape('', 85, 215, 300, 260, '#c991ae', '#c991ae'),
          shape('', 490, 215, 300, 260, '#dfac91', '#dfac91'),
          shape('', 895, 215, 300, 260, '#9faed2', '#9faed2'),
          text('01', 125, 280, 220, 100, 55, '#ffffff'),
          text('02', 530, 280, 220, 100, 55, '#ffffff'),
          text('03', 935, 280, 220, 100, 55, '#ffffff'),
          text('Konuşmacı adı', 90, 500, 290, 45, 25, '#452e4c'),
          text('Konu / kurum', 90, 550, 290, 40, 18, '#896a80'),
          text('Konuşmacı adı', 495, 500, 290, 45, 25, '#452e4c'),
          text('Konu / kurum', 495, 550, 290, 40, 18, '#896a80'),
          text('Konuşmacı adı', 900, 500, 290, 45, 25, '#452e4c'),
          text('Konu / kurum', 900, 550, 290, 40, 18, '#896a80'),
        ], 'İsimleri, kurumları ve konuşma başlıklarını ekleyin.'),
        slide('event-closing', 'Kapanış', '#ef765f', [
          shape('', 810, 95, 365, 520, '#f7d67d', '#f7d67d'),
          text('GÖRÜŞMEK ÜZERE', 90, 100, 670, 45, 18, '#713b43'),
          text('Bir sonraki\nbuluşmada!', 90, 180, 700, 205, 60, '#ffffff'),
          text('Katılımınız ve paylaştığınız fikirler için teşekkürler.', 95, 440, 650, 75, 24, '#fff2e8'),
          text('İLETİŞİM BİLGİSİ  /  WEB ADRESİ', 95, 600, 660, 45, 16, '#713b43'),
          symbol('star', 900, 235, 180, '#9c4a53'),
        ], 'Katılımcılara teşekkür edin ve iletişim bilgilerinizi paylaşın.'),
      ],
    },
  },
]

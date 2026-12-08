# Türkçe karakterler ve ensure_ascii

Source: https://cengizhandemiir.github.io/notes/ensure-ascii/

Not · 17 Kasım 2026

Yapay zekâ asistanımızın rapor araması tablo satırlarının içinde de kelime arıyor. Türkçe harf içeren kelimelerde ise sonuç çoğu zaman boş dönüyordu: “kişisel” diye aradığınızda, içinde “Kişisel” geçen tablolar gelmiyordu.

## Sebep: varsayılan değer

Raporları Elasticsearch’e yazan servis, tabloları `json.dumps` ile tek bir metne çevirip saklıyordu. Python’da `ensure_ascii` varsayılan olarak `True`; ASCII dışındaki her harf `\uXXXX` kaçışına dönüşüyor:

```
>>> print(json.dumps("şık"))
"\u015f\u0131k"
>>> print(json.dumps("şık", ensure_ascii=False))
"şık"
```

İki çıktı da geçerli JSON ve `json.loads` ikisinden de aynı “şık” kelimesini geri veriyor. Sorun, bu metnin Elasticsearch’te bir metin alanı olarak durması. Analyzer’ın önünde artık çözülecek bir JSON yok, düz bir karakter dizisi var. Ters bölü işareti kelimeyi ikiye bölüyor: `Ki\u015fisel`, `ki` ve `u015fisel` diye iki token oluyor. Dizinde “kişisel” diye bir token hiç oluşmadığı için arama onu bulamıyor.

Elasticsearch’teki belgelerin yaklaşık %51’i bu kaçışları taşıyordu. Aynı tabloları yeniden yazan iki yer daha, aynı varsayılanla aynı biçimi üretiyordu.

## Değiştirmeden önce

Kaçışlı biçime güvenen bir okuyucu var mı diye baktım:

- MongoDB’deki kopya zaten ham Unicode harflerle, yerel bir liste olarak duruyor.
- Elasticsearch’ten okuyan her yer metni `json.loads` ile çözüyor; çözülmüş değer iki biçimde de aynı.
- `ensure_ascii` deponun geçmişinde hiç geçmiyordu. Yani bu bilinçli bir tercih değil, varsayılandı.
- Elasticsearch istemcisi isteğin dış gövdesini zaten `ensure_ascii=False` ile yazıyordu; başlık gibi alanlar bugün de ham Türkçe gidiyor.

Tek gerçek risk, eşi olmayan bir vekil karakterdi (lone surrogate). Kaçışlı yazımda `\ud83d` olarak zararsızca geçiyor; `ensure_ascii=False` ise onu olduğu gibi bırakıyor ve katı bir UTF-8 kodlaması bu metni reddediyor. Emoji içeren 300 belgede ve düzenli ifadeyle bulduğum 40 adayda bu karakterden hiç çıkmadı.

## Düzeltme

Üç yazıcıda da `json.dumps(..., ensure_ascii=False)`. Gerçek bir üretim içgörüsünü düzeltilmiş koddan geçirdim: Türkçe harfler ham yazıldı ve `json.loads` sonrasında satırlar birebir aynı çıktı.

Eski belgeler için ayrı bir taşıma gerekmedi. Rapor dizini yalnızca yaklaşık 18–21 gün geriye gidiyor, kaçışlı belgeler bu süre içinde kendiliğinden düşüyor.

Aynı haftaki arama işinin tamamı [Report search in 300 ms](https://cengizhandemiir.github.io/work/report-search/) yazısında (İngilizce).

[Tüm notlar](https://cengizhandemiir.github.io/notes/)

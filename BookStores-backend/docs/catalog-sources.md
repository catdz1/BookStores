# Vietnamese book catalog sources

The seed stores bibliographic identifiers and short, original descriptions. Publisher and library records below are the references for the selected editions. Prices and stock counts in `prisma/seed.ts` are simulated values for development; they are not current retail prices or real inventory.

| Title | ISBN-13 | Bibliographic source | Open Library exact ISBN lookup |
|---|---:|---|---|
| Cho tôi xin một vé đi tuổi thơ | `9786041218437` | [NXB Trẻ](https://www.nxbtre.com.vn/sach/cho-toi-xin-mot-ve-di-tuoi-tho-157165.html) | Not found |
| Mắt biếc | `9786041198289` | [NXB Trẻ](https://www.nxbtre.com.vn/sach/mat-biec-146373.html) | Not found |
| Tôi thấy hoa vàng trên cỏ xanh | `9786041273955` | [NXB Trẻ](https://www.nxbtre.com.vn/sach/toi-thay-hoa-vang-tren-co-xanh-158776.html) | Not found |
| Cô gái đến từ hôm qua | `9786041200289` | [NXB Trẻ](https://www.nxbtre.com.vn/sach/co-gai-den-tu-hom-qua-truyen-dai-146382.html) | Not found |
| Cánh đồng bất tận | `9786041266001` | [NXB Trẻ](https://www.nxbtre.com.vn/sach/canh-dong-bat-tan-158920.html) | Match: [OL62554622M](https://openlibrary.org/books/OL62554622M) |
| Gáy người thì lạnh | `9786041198616` | [NXB Trẻ](https://www.nxbtre.com.vn/sach/gay-nguoi-thi-lanh-146632.html) | Not found |
| Búp sen xanh | `9786042002790` | [NXB Kim Đồng](https://nxbkimdong.com.vn/bup-sen-xanh-26) | Not found |
| Dế Mèn phiêu lưu ký | `9786042259101` | [NXB Kim Đồng](https://nxbkimdong.com.vn/de-men-phieu-luu-ki?view=amp) | Not found |
| Tâm lý học về tiền | `9786043561500` | [VNU Library catalog](https://opac.vnulib.edu.vn/record%3Db1415741~S1%2Avie) | Not found |
| Đắc nhân tâm | `9786045843482` | [Ho Chi Minh City General Sciences Library](https://phucvu.thuvientphcm.gov.vn/Item/ItemDetail/553575) | Not found |

The Open Library check was a low-volume ISBN lookup. Only the exact ISBN `9786041266001` returned an edition record; no verified usable cover was available, so all seeded `coverUrl` values remain `null` and the storefront's existing fallback is used. “Not found” means the lookup returned no exact ISBN record, not that no similarly titled work exists in that catalog.

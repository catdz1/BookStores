# Vietnamese Book Catalog Design

## Intent

Replace the five demo catalog entries with a small, realistic set of ten Vietnamese-language books for this personal project. Bibliographic facts will be checked against publisher or library records. Open Library will be used only when it has a matching edition; its [contributed catalog data is CC0](https://openlibrary.org/help/faq/using), while its [API is intended for low-volume human-facing lookups](https://openlibrary.org/developers/api), not bulk harvesting.

## Existing behavior

`prisma/seed.ts` upserts five sample books and three categories. `Book` already stores title, author, ISBN, description, cover URL, VND price, stock, featured status, and category. No schema change or new API is needed. Existing demo rows should be archived (`active=false`) rather than deleted, so order history and foreign keys remain intact.

## Approaches

1. Use only Open Library matches. This keeps sourcing simple but does not provide reliable coverage for Vietnamese books.
2. Curate ten titles from publisher and library records, using Open Library when an exact edition is present. **Chosen:** better Vietnamese coverage, verifiable ISBNs, and no dependence on a bulk API.
3. Import a user-supplied list. This would be the most personal selection, but no list is available yet.

## Selected initial catalog

| Title | Author | ISBN | Category | Bibliographic source |
|---|---|---:|---|---|
| Cho tôi xin một vé đi tuổi thơ | Nguyễn Nhật Ánh | 9786041218437 | Văn học | [NXB Trẻ](https://www.nxbtre.com.vn/sach/cho-toi-xin-mot-ve-di-tuoi-tho-157165.html) |
| Mắt biếc | Nguyễn Nhật Ánh | 9786041198289 | Văn học | [NXB Trẻ](https://www.nxbtre.com.vn/sach/mat-biec-146373.html) |
| Tôi thấy hoa vàng trên cỏ xanh | Nguyễn Nhật Ánh | 9786041273955 | Văn học | [NXB Trẻ](https://www.nxbtre.com.vn/sach/toi-thay-hoa-vang-tren-co-xanh-158776.html) |
| Cô gái đến từ hôm qua | Nguyễn Nhật Ánh | 9786041200289 | Văn học | [NXB Trẻ](https://www.nxbtre.com.vn/sach/co-gai-den-tu-hom-qua-truyen-dai-146382.html) |
| Cánh đồng bất tận | Nguyễn Ngọc Tư | 9786041266001 | Văn học | [NXB Trẻ](https://www.nxbtre.com.vn/sach/canh-dong-bat-tan-158920.html) |
| Gáy người thì lạnh | Nguyễn Ngọc Tư | 9786041198616 | Văn học | [NXB Trẻ](https://www.nxbtre.com.vn/sach/gay-nguoi-thi-lanh-146632.html) |
| Búp sen xanh | Sơn Tùng | 9786042002790 | Văn học | [NXB Kim Đồng](https://nxbkimdong.com.vn/bup-sen-xanh-26) |
| Dế Mèn phiêu lưu ký | Tô Hoài | 9786042259101 | Văn học | [NXB Kim Đồng](https://nxbkimdong.com.vn/de-men-phieu-luu-ki?view=amp) |
| Tâm lý học về tiền | Morgan Housel; Hoàng Thị Minh Phúc dịch | 9786043561500 | Kinh doanh | [VNU Library](https://opac.vnulib.edu.vn/record%3Db1415741~S1%2Avie) |
| Đắc nhân tâm | Dale Carnegie; First News | 9786045843482 | Kỹ năng sống | [HCMC General Sciences Library](https://phucvu.thuvientphcm.gov.vn/Item/ItemDetail/553575) |

The ISBNs identify specific editions. Keep edition-specific metadata together; do not merge records solely because two editions share a title. Use concise original descriptions based on bibliographic facts rather than copying publisher marketing blurbs. Use an Open Library cover only when an exact record exists and a usable cover is available; otherwise leave `coverUrl` empty and retain the storefront's designed fallback.

## Data behavior and limits

- `priceVnd` and `stock` remain clearly documented demo values for the personal project; they do not claim to represent current retail prices or real inventory.
- Keep the current schema and categories; seed all ten books as active, feature a small subset, and archive demo-only slugs not reused by the new catalog.
- Add `docs/catalog-sources.md` with source links and ISBNs for maintenance. Do not add copied full descriptions or downloaded cover files.
- No Google Books import: [its terms restrict permanent copies of API content](https://developers.google.com/books/terms). Open Library requests must remain low-volume and identified; no bulk API harvesting.

## Approval needed

This design covers replacing the demo seed data with the ten listed Vietnamese-language editions, archiving unused demo rows, and documenting source provenance. No code, data, or migrations will change until this design is approved.

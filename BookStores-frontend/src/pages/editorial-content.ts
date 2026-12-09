export type EditorialArticle = {
  slug: string
  title: string
  excerpt: string
  category: string
  author: string
  publishedAt: string
  readingTime: string
  lead: string
  sections: Array<{ heading: string; paragraphs: string[] }>
}

export const editorialArticles: EditorialArticle[] = [
  {
    slug: 'doc-lai-cho-toi-xin-mot-ve-di-tuoi-tho',
    title: 'Đọc lại “Cho tôi xin một vé đi tuổi thơ” khi đã trưởng thành',
    excerpt: 'Một cuốn sách mỏng mở ra ký ức tuổi nhỏ, đồng thời nhắc người lớn nhìn thế giới bằng sự tò mò đã từng có.',
    category: 'Đọc và nghĩ', author: 'Ban biên tập BookStores', publishedAt: '09/12/2026', readingTime: '4 phút đọc',
    lead: 'Nguyễn Nhật Ánh kể câu chuyện bằng giọng của một người lớn nhớ lại tuổi thơ. Những trò nghịch dại khiến ta bật cười, còn góc nhìn của người trưởng thành làm những trang sách có thêm một lớp suy ngẫm.',
    sections: [
      { heading: 'Một thế giới có luật riêng', paragraphs: ['Nhóm bạn nhỏ tự đặt tên cho thế giới của mình và thử thách những quy tắc mà người lớn xem là đương nhiên. Sự hồn nhiên ấy không chỉ tạo nên tiếng cười; nó khiến người đọc tự hỏi bao giờ sự tò mò của mình bắt đầu nhường chỗ cho thói quen.', 'Các chi tiết nhỏ như trò chơi, lời gọi nhau và những hiểu lầm quen thuộc giữ cho câu chuyện gần gũi mà không biến tuổi thơ thành một bức tranh hoàn toàn êm đềm.'] },
      { heading: 'Vì sao cuốn sách vẫn hợp với người lớn?', paragraphs: ['Người lớn có thể đọc cuốn sách như một chuyến trở về, nhưng cũng có thể nhìn nó như một lời nhắc: trẻ em cần được lắng nghe và người trưởng thành vẫn có thể học cách vui chơi, đặt câu hỏi.', 'Đây là lựa chọn nhẹ nhàng cho một buổi đọc ngắn, hoặc một cuốn sách để cùng trò chuyện giữa các thế hệ.'] },
    ],
  },
  {
    slug: 'de-men-va-bai-hoc-truong-thanh',
    title: 'Từ chuyến phiêu lưu của Dế Mèn đến bài học về trách nhiệm',
    excerpt: 'Tác phẩm thiếu nhi kinh điển của Tô Hoài vẫn gợi nhiều cuộc trò chuyện về hành động, hậu quả và tình bạn.',
    category: 'Tác giả & tác phẩm', author: 'Ban biên tập BookStores', publishedAt: '06/12/2026', readingTime: '5 phút đọc',
    lead: 'Dế Mèn bắt đầu hành trình với sự tự tin có phần kiêu căng. Những cuộc gặp trên đường đi buộc chú dế trẻ nhận ra rằng trưởng thành không chỉ là đi xa, mà còn là biết chịu trách nhiệm với lựa chọn của mình.',
    sections: [
      { heading: 'Một nhân vật có thể mắc lỗi', paragraphs: ['Điều làm chuyến phiêu lưu đáng nhớ là nhân vật chính không hoàn hảo ngay từ đầu. Tính bồng bột tạo ra va vấp, và chính việc phải đối diện với hậu quả khiến hành trình có sức nặng.', 'Tô Hoài xây dựng một thế giới loài vật giàu chuyển động, nơi mỗi cuộc gặp đều mở ra một cách nhìn mới về lòng can đảm và sự cảm thông.'] },
      { heading: 'Đọc cùng trẻ em', paragraphs: ['Người lớn có thể cùng trẻ dừng lại sau mỗi chặng đường và hỏi: nhân vật có thể làm gì khác đi, và quyết định đó ảnh hưởng đến ai? Cách đọc đối thoại giúp bài học tự hiện ra thay vì chỉ biến câu chuyện thành lời răn.', 'Ngôn ngữ giàu hình ảnh cũng khiến tác phẩm phù hợp để đọc thành tiếng và cùng khám phá các chi tiết về thiên nhiên.'] },
    ],
  },
  {
    slug: 'sach-cong-nghe-cho-nguoi-moi-bat-dau',
    title: 'Chọn sách công nghệ theo mục tiêu học, không theo độ dày',
    excerpt: 'Clean Code, The Pragmatic Programmer và Eloquent JavaScript phục vụ những nhu cầu khác nhau trên hành trình lập trình.',
    category: 'Gợi ý đọc', author: 'Ban biên tập BookStores', publishedAt: '02/12/2026', readingTime: '6 phút đọc',
    lead: 'Một cuốn sách kỹ thuật hữu ích không nhất thiết là cuốn bao quát mọi thứ. Hãy bắt đầu bằng câu hỏi bạn đang cần giải quyết: học ngôn ngữ, hiểu thuật toán hay cải thiện cách tổ chức mã nguồn.',
    sections: [
      { heading: 'Nếu đang học JavaScript', paragraphs: ['Eloquent JavaScript đi từ nền tảng ngôn ngữ đến trình duyệt và Node.js, đồng thời có bài tập để người đọc tự viết chương trình. Đọc theo từng chương và hoàn thành bài tập thường hiệu quả hơn chỉ đọc lướt.', 'Nếu mục tiêu là nền tảng khoa học máy tính, Introduction to Algorithms có phạm vi rộng và đòi hỏi chuẩn bị toán học, vì vậy nên dùng như giáo trình tham khảo có lộ trình.'] },
      { heading: 'Nếu muốn làm mã dễ bảo trì hơn', paragraphs: ['Clean Code và The Pragmatic Programmer tập trung vào thói quen làm nghề, thiết kế và quy trình. Hai cuốn sách có nhiều ví dụ và quan điểm từ bối cảnh công nghệ khác với hiện nay, nên hãy đối chiếu nguyên tắc với dự án và ngôn ngữ đang sử dụng.', 'Chọn một vấn đề thật trong mã của bạn, đọc chương liên quan, rồi thử một thay đổi nhỏ. Cách đó giúp biến ý tưởng trong sách thành kỹ năng có thể kiểm chứng.'] },
    ],
  },
  {
    slug: 'doc-tam-ly-hoc-ve-tien-bang-cau-hoi',
    title: 'Đọc “Tâm lý học về tiền” bằng những câu hỏi của riêng mình',
    excerpt: 'Morgan Housel dùng câu chuyện để nói về rủi ro, thời gian và cách mỗi người định nghĩa một cuộc sống đủ đầy.',
    category: 'Gợi ý đọc', author: 'Ban biên tập BookStores', publishedAt: '28/11/2026', readingTime: '4 phút đọc',
    lead: 'Thay vì tìm một công thức làm giàu, cuốn sách mời người đọc xem xét trải nghiệm nào đang ảnh hưởng đến quyết định tiền bạc của mình. Vì vậy, một cuốn sổ ghi chú có thể hữu ích không kém việc đọc hết các chương.',
    sections: [
      { heading: 'Tách dữ kiện khỏi phản ứng', paragraphs: ['Những câu chuyện trong sách cho thấy con người thường đánh giá rủi ro và thành công qua trải nghiệm cá nhân. Khi gặp một quyết định tài chính, hãy thử viết riêng điều mình biết, điều mình đang giả định và điều mình sợ mất.', 'Cách ghi chú này không thay thế tư vấn tài chính, nhưng giúp làm rõ suy nghĩ trước khi hành động.'] },
      { heading: 'Một nhịp đọc chậm', paragraphs: ['Mỗi chương có thể trở thành một câu hỏi để tự trả lời: mình đang theo đuổi điều gì, cần bao nhiêu là đủ, và quyết định này có phù hợp với thời gian của mình không?', 'Cuốn sách phù hợp với độc giả muốn suy nghĩ về hành vi tài chính cá nhân hơn là tìm bảng tính hay hướng dẫn đầu tư từng bước.'] },
    ],
  },
]

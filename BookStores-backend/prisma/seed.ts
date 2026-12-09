import { OrderStatus, PaymentMethod, PaymentStatus, UserRole } from '../src/generated/prisma/client.js'
import bcrypt from 'bcryptjs'
import { prisma } from '../src/lib/prisma.js'

type BookSeed = readonly [category: string, slug: string, title: string, author: string, publisher: string, isbn: string, publishedYear: number, language: string, format: string, priceVnd: number, stock: number, description: string]
const categories = [
  { name: 'Tình cảm & Tâm lý', slug: 'tinh-cam-tam-ly', summary: 'Tiểu thuyết giàu cảm xúc và sách khám phá đời sống nội tâm.' },
  { name: 'Giả tưởng & Khoa học viễn tưởng', slug: 'gia-tuong-khvt', summary: 'Những thế giới tưởng tượng, tương lai và hành trình vượt khỏi giới hạn.' },
  { name: 'Trinh thám, Bí ẩn & Giật gân', slug: 'trinh-tham-bi-an', summary: 'Vụ án, bí mật và những câu chuyện khiến độc giả muốn lật trang tiếp theo.' },
  { name: 'Tôn giáo, Lịch sử & Tiểu sử', slug: 'ton-giao-lich-su', summary: 'Tư tưởng, lịch sử nhân loại và cuộc đời những nhân vật có ảnh hưởng.' },
]
const books: BookSeed[] = [
  ['tinh-cam-tam-ly','mat-biec','Mắt biếc','Nguyễn Nhật Ánh','NXB Trẻ','9786041198289',2019,'Tiếng Việt','Bìa mềm',110000,36,'Từ làng Đo Đo đến những năm tháng trưởng thành, Ngạn mang theo tình cảm đơn phương dành cho Hà Lan. Câu chuyện gợi suy ngẫm về ký ức và những điều đẹp đẽ không phải lúc nào cũng được đáp lại.'],
  ['tinh-cam-tam-ly','cho-toi-xin-mot-ve-di-tuoi-tho','Cho tôi xin một vé đi tuổi thơ','Nguyễn Nhật Ánh','NXB Trẻ','9786041218437',2008,'Tiếng Việt','Bìa mềm',90000,28,'Bốn người bạn nhỏ nhìn thế giới bằng trí tưởng tượng và những trò nghịch ngợm riêng. Tác phẩm gợi người trưởng thành nhớ lại tuổi thơ và suy ngẫm về cách ta đánh mất sự hồn nhiên.'],
  ['tinh-cam-tam-ly','tam-ly-hoc-ve-tien','Tâm lý học về tiền','Morgan Housel','NXB Dân Trí','9786043561500',2021,'Tiếng Việt','Bìa mềm',189000,30,'Qua những câu chuyện ngắn, Morgan Housel giải thích cách trải nghiệm và cảm xúc chi phối quyết định tài chính, từ tiết kiệm và rủi ro đến câu hỏi thế nào là đủ.'],
  ['tinh-cam-tam-ly','pride-and-prejudice','Pride and Prejudice','Jane Austen','Penguin Classics','9780141439518',2003,'Tiếng Anh','Bìa mềm',145000,22,'Elizabeth Bennet and Mr. Darcy confront first impressions, family expectations, and pride in a comedy of manners set in Regency England.'],
  ['tinh-cam-tam-ly','little-women','Little Women','Louisa May Alcott','Puffin Books','9780147514011',2019,'Tiếng Anh','Bìa cứng',235000,16,'The four March sisters grow up during the American Civil War, each finding her own way through ambition, friendship, loss, and family life.'],
  ['tinh-cam-tam-ly','norwegian-wood','Norwegian Wood','Haruki Murakami','Vintage','9780375704024',2000,'Tiếng Anh','Bìa mềm',225000,19,'Toru Watanabe recalls student life in Tokyo and his relationships with Naoko and Midori in a coming-of-age story about grief and intimacy.'],
  ['tinh-cam-tam-ly','mans-search-for-meaning',"Man's Search for Meaning",'Viktor E. Frankl','Beacon Press','9780807014271',2006,'Tiếng Anh','Bìa mềm',195000,20,'Psychiatrist Viktor Frankl reflects on surviving concentration camps and introduces logotherapy, his approach centered on the human search for meaning.'],
  ['tinh-cam-tam-ly','the-bell-jar','The Bell Jar','Sylvia Plath','Harper Perennial','9780060837020',2005,'Tiếng Anh','Bìa mềm',205000,14,'Esther Greenwood’s struggles with identity and mental illness form a sharply observed portrait of expectation and recovery.'],
  ['gia-tuong-khvt','dune-frank-herbert','Dune','Frank Herbert','Ace Books','9780441172719',1990,'Tiếng Anh','Bìa mềm',245000,18,'On Arrakis, Paul Atreides becomes entangled in a struggle over spice, political power, ecology, religion, and survival.'],
  ['gia-tuong-khvt','the-hobbit','The Hobbit','J. R. R. Tolkien','Mariner Books','9780547928227',2012,'Tiếng Anh','Bìa mềm',195000,25,'Bilbo Baggins leaves home to accompany a company of dwarves on a quest to reclaim treasure from the dragon Smaug.'],
  ['gia-tuong-khvt','harry-potter-sorcerers-stone','Harry Potter and the Sorcerer’s Stone','J. K. Rowling','Scholastic','9780590353427',1999,'Tiếng Anh','Bìa mềm',215000,20,'Harry discovers that he is a wizard and begins his first year at Hogwarts, where friendship and a mysterious stone lead to danger.'],
  ['gia-tuong-khvt','the-fellowship-of-the-ring','The Fellowship of the Ring','J. R. R. Tolkien','Mariner Books','9780547928210',2012,'Tiếng Anh','Bìa mềm',249000,15,'Frodo inherits a powerful ring and sets out with companions to keep it from Sauron in the first volume of The Lord of the Rings.'],
  ['gia-tuong-khvt','the-martian','The Martian','Andy Weir','Crown','9780553418026',2014,'Tiếng Anh','Bìa mềm',219000,21,'Stranded alone on Mars, astronaut Mark Watney uses scientific ingenuity and humor to stay alive while Earth plans a rescue.'],
  ['gia-tuong-khvt','nineteen-eighty-four','Nineteen Eighty-Four','George Orwell','Signet Classics','9780451524935',1950,'Tiếng Anh','Bìa mềm',125000,27,'Winston Smith lives under an authoritarian state that monitors private life and rewrites the past in Orwell’s dystopian classic.'],
  ['gia-tuong-khvt','the-three-body-problem','The Three-Body Problem','Cixin Liu','Tor Books','9780765382030',2016,'Tiếng Anh','Bìa mềm',265000,12,'A secret military project contacts an alien civilization whose unstable home world faces catastrophe, linking physics, history, and first contact.'],
  ['gia-tuong-khvt','the-left-hand-of-darkness','The Left Hand of Darkness','Ursula K. Le Guin','Ace Books','9780441478125',2000,'Tiếng Anh','Bìa mềm',189000,13,'Envoy Genly Ai travels to Gethen to invite it into an interplanetary alliance in a novel about gender, loyalty, and cultural understanding.'],
  ['trinh-tham-bi-an','murder-on-the-orient-express','Murder on the Orient Express','Agatha Christie','William Morrow','9780062693662',2017,'Tiếng Anh','Bìa cứng',245000,17,'A snowbound train and a carriage full of suspects give Hercule Poirot one of his most celebrated cases.'],
  ['trinh-tham-bi-an','and-then-there-were-none','And Then There Were None','Agatha Christie','William Morrow','9780062073488',2011,'Tiếng Anh','Bìa mềm',165000,23,'Ten strangers arrive on an isolated island and discover that each is accused of a past wrong as guests disappear one by one.'],
  ['trinh-tham-bi-an','the-hound-of-the-baskervilles','The Hound of the Baskervilles','Arthur Conan Doyle','Penguin Classics','9780140437867',2001,'Tiếng Anh','Bìa mềm',115000,26,'Sherlock Holmes and Dr. Watson investigate a family curse said to haunt the Devon moors.'],
  ['trinh-tham-bi-an','the-da-vinci-code','The Da Vinci Code','Dan Brown','Anchor','9780307474278',2009,'Tiếng Anh','Bìa mềm',185000,19,'Symbologist Robert Langdon follows coded clues after a murder at the Louvre in a fast-paced art and history thriller.'],
  ['trinh-tham-bi-an','the-girl-with-the-dragon-tattoo','The Girl with the Dragon Tattoo','Stieg Larsson','Vintage','9780307454546',2009,'Tiếng Anh','Bìa mềm',225000,14,'Journalist Mikael Blomkvist and hacker Lisbeth Salander investigate a decades-old disappearance in a powerful family.'],
  ['trinh-tham-bi-an','the-silent-patient','The Silent Patient','Alex Michaelides','Celadon Books','9781250301697',2019,'Tiếng Anh','Bìa mềm',199000,18,'A psychotherapist tries to understand why painter Alicia Berenson stopped speaking after being accused of killing her husband.'],
  ['trinh-tham-bi-an','the-big-sleep','The Big Sleep','Raymond Chandler','Vintage Crime','9780394758282',1988,'Tiếng Anh','Bìa mềm',155000,15,'Private detective Philip Marlowe navigates blackmail, secrets, and murder in a morally tangled Los Angeles.'],
  ['trinh-tham-bi-an','the-thursday-murder-club','The Thursday Murder Club','Richard Osman','Penguin Books','9781984880987',2021,'Tiếng Anh','Bìa cứng',289000,11,'Four retirement-community residents examine unsolved crimes and use curiosity, experience, and friendship to investigate a new murder.'],
  ['ton-giao-lich-su','sapiens-luoc-su-loai-nguoi','Sapiens: Lược sử loài người','Yuval Noah Harari','NXB Tri Thức','9786043400502',2022,'Tiếng Việt','Bìa mềm',230000,25,'Harari traces turning points in human history and asks how shared stories, institutions, and beliefs helped people cooperate on a large scale.'],
  ['ton-giao-lich-su','homo-deus-luoc-su-tuong-lai','Homo Deus: Lược sử tương lai','Yuval Noah Harari','NXB Thế Giới','9786047757145',2022,'Tiếng Việt','Bìa mềm',240000,17,'A reflection on technology and the future that asks how changing ideas of happiness, life, and intelligence may reshape human ambitions.'],
  ['ton-giao-lich-su','the-diary-of-a-young-girl','The Diary of a Young Girl','Anne Frank','Bantam','9780553296983',1993,'Tiếng Anh','Bìa mềm',155000,20,'Anne Frank’s diary records the thoughts and daily life of a Jewish teenager hiding with her family during the Nazi occupation.'],
  ['ton-giao-lich-su','long-walk-to-freedom','Long Walk to Freedom','Nelson Mandela','Little, Brown and Company','9780316548182',2013,'Tiếng Anh','Bìa mềm',329000,10,'Nelson Mandela recounts his childhood, political awakening, imprisonment, and work toward a democratic South Africa.'],
  ['ton-giao-lich-su','educated-tara-westover','Educated','Tara Westover','Random House','9780399590504',2018,'Tiếng Anh','Bìa mềm',285000,13,'Tara Westover describes growing up in an isolated family and finding formal education as a route to a wider world.'],
  ['ton-giao-lich-su','a-brief-history-of-time','A Brief History of Time','Stephen Hawking','Bantam','9780553380163',1998,'Tiếng Anh','Bìa mềm',189000,21,'Hawking introduces questions about the universe, from the Big Bang and black holes to the nature of time.'],
  ['ton-giao-lich-su','the-art-of-war-sun-tzu','The Art of War','Sun Tzu','Shambhala','9781590302255',2005,'Tiếng Anh','Bìa cứng',175000,19,'The ancient Chinese treatise considers preparation, intelligence, leadership, and the costs of conflict.'],
  ['ton-giao-lich-su','experiments-with-truth-gandhi','The Story of My Experiments with Truth','M. K. Gandhi','Penguin Random House India','9788172343118',2009,'Tiếng Anh','Bìa mềm',215000,12,'Gandhi reflects on his early life and the principles of truth, nonviolence, and self-discipline that shaped his public work.'],
]
const readers = [
  { email: 'reader.lan@bookstores.demo', fullName: 'Lê Minh Lan' },
  { email: 'reader.minh@bookstores.demo', fullName: 'Phạm Hoàng Minh' },
  { email: 'reader.an@bookstores.demo', fullName: 'Nguyễn Thảo An' },
  { email: 'reader.huy@bookstores.demo', fullName: 'Trần Quốc Huy' },
]
const reviews = [
  ['mat-biec',0,5,'Giọng kể nhẹ nhàng nhưng để lại dư âm lâu. Mình thích cách câu chuyện cho thấy ký ức và lựa chọn đi theo một người qua nhiều năm.'],
  ['cho-toi-xin-mot-ve-di-tuoi-tho',1,5,'Đọc cùng con và cả hai đều tìm thấy điều mình thích. Những trò nghịch ngợm vui nhộn nhưng phần suy ngẫm cũng gần gũi.'],
  ['tam-ly-hoc-ve-tien',2,4,'Ví dụ dễ hiểu giúp mình suy nghĩ lại về tiết kiệm và rủi ro. Sách thiên về hành vi hơn là công thức làm giàu nhanh.'],
  ['pride-and-prejudice',3,5,'Đối thoại duyên dáng và Elizabeth rất có cá tính. Câu chuyện vừa lãng mạn vừa quan sát xã hội sắc sảo.'],
  ['little-women',0,5,'Tình cảm chị em được viết ấm áp, mỗi nhân vật đều có con đường riêng.'],
  ['norwegian-wood',1,4,'Một câu chuyện trầm lắng về mất mát và tuổi trưởng thành. Nên đọc chậm để theo kịp sắc thái cảm xúc.'],
  ['mans-search-for-meaning',2,5,'Sách khiến mình suy nghĩ về ý nghĩa mà mỗi người tự lựa chọn trong giai đoạn khó khăn.'],
  ['the-bell-jar',3,4,'Văn phong sắc và giàu quan sát. Nội dung về sức khỏe tinh thần khá nặng nhưng chân thực.'],
  ['dune-frank-herbert',0,5,'Thế giới Arrakis được xây dựng công phu. Khởi đầu có nhiều thuật ngữ nhưng càng đọc càng cuốn.'],
  ['the-hobbit',1,5,'Một cuộc phiêu lưu giàu trí tưởng tượng. Bilbo là nhân vật khiến mình bất ngờ nhất.'],
  ['the-martian',2,5,'Các vấn đề kỹ thuật được kể hài hước và dễ theo dõi, luôn muốn biết nhân vật xử lý sự cố tiếp theo ra sao.'],
  ['nineteen-eighty-four',3,4,'Tác phẩm đáng suy ngẫm về quyền lực và ngôn ngữ; nhiều ý tưởng vẫn gợi liên hệ với hiện tại.'],
  ['murder-on-the-orient-express',0,5,'Manh mối được cài tinh tế và đoạn kết rất đáng nhớ. Đây là vụ Poirot mình thích nhất.'],
  ['and-then-there-were-none',1,5,'Không khí căng thẳng được duy trì đến cuối. Mình đã đổi giả thuyết vài lần trước khi biết sự thật.'],
  ['the-silent-patient',2,4,'Cấu trúc kể chuyện lôi cuốn và cú ngoặt tốt. Nhân vật khiến mình muốn xem lại các chi tiết trước đó.'],
  ['sapiens-luoc-su-loai-nguoi',3,5,'Cách trình bày mở ra nhiều chủ đề lịch sử và xã hội. Mình đọc từng phần rồi tìm thêm tài liệu để đào sâu.'],
] as const
const editorial = [
  { slug: 'doc-lai-mat-biec-va-ky-uc', title: 'Đọc lại Mắt biếc: ký ức, lựa chọn và những điều không trở lại', excerpt: 'Một cuộc đọc chậm về tuổi thơ, tình yêu đơn phương và khoảng cách giữa điều ta nhớ với điều đã xảy ra.', category: 'Điểm sách & Phê bình', authorName: 'Ban biên tập BookStores', readTimeMinutes: 5, coverImage: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1200&q=85', isFeatured: true, featuredBookSlugs: ['mat-biec','cho-toi-xin-mot-ve-di-tuoi-tho'], publishedAt: new Date('2026-12-08T08:00:00.000Z'), content: 'Mắt biếc thường được nhớ như một câu chuyện tình buồn, nhưng khi đọc lại, điều ở lại lâu hơn có thể là cách ký ức định hình hiện tại. Ngạn kể về Hà Lan bằng tình cảm chân thành, song ký ức ấy cũng là một lăng kính giữ nguyên một phần tuổi thơ và khiến người kể khó bước ra khỏi hình dung mình đã tạo dựng.\n\nNguyễn Nhật Ánh đặt các nhân vật trước những lựa chọn đời thường. Mỗi người lớn lên, rời làng, đổi thay và chịu trách nhiệm với con đường mình chọn. Sự không trùng khít giữa mong muốn của Ngạn và cuộc đời Hà Lan làm nên nỗi buồn của tác phẩm.\n\nĐọc cuốn sách hôm nay, ta có thể tự hỏi: ta đang yêu một con người ở hiện tại, hay cố giữ hình ảnh thuộc về quá khứ? Nhịp kể trong trẻo không phán xét mà mở ra một khoảng lặng để người đọc nhìn lại điều mình từng muốn níu giữ.\n\nMắt biếc không chỉ kể về tình yêu không thành. Cuốn sách còn nói về trưởng thành: ký ức đẹp vẫn quý giá, dù nó không thể quyết định thay cho hiện tại.' },
  { slug: 'nguyen-nhat-anh-va-tieng-noi-tuoi-tho', title: 'Nguyễn Nhật Ánh và cách giữ lại tiếng nói tuổi thơ', excerpt: 'Nhìn vào thế giới trẻ thơ và sự kiên nhẫn phía sau một giọng kể tưởng như giản dị.', category: 'Phỏng vấn tác giả', authorName: 'Mai An', readTimeMinutes: 4, coverImage: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=85', isFeatured: false, featuredBookSlugs: ['mat-biec','cho-toi-xin-mot-ve-di-tuoi-tho'], publishedAt: new Date('2026-12-06T08:00:00.000Z'), content: 'Trong nhiều tác phẩm, trẻ em không phải là người lớn thu nhỏ. Các em có cách giải thích riêng về luật lệ, tình bạn, công bằng và những điều bí ẩn. Giọng kể của Nguyễn Nhật Ánh thường bắt đầu từ góc nhìn ấy, nhờ vậy câu chuyện vừa hài hước vừa tôn trọng thế giới nội tâm của nhân vật nhỏ tuổi.\n\nMột chi tiết có thể tạo nên tiếng cười, rồi vài trang sau trở thành nơi người đọc nhận ra sự cô đơn, lòng tốt hoặc nỗi sợ bị bỏ lại. Tác giả để hành động, trò chơi và đối thoại làm công việc của chúng.\n\nTuổi thơ trong truyện không được tô hồng hoàn toàn; nhân vật mắc lỗi, ghen tị và hiểu lầm nhau. Nhưng các em cũng được trao cơ hội sửa sai và lớn lên. Đọc những cuốn sách này cùng trẻ nhỏ có thể mở đầu cuộc trò chuyện về cảm xúc; người lớn cũng có thể đọc để nhớ rằng sự nghiêm túc của trẻ em xứng đáng được lắng nghe.' },
  { slug: 'mot-ban-dich-song-duoc-trong-tieng-viet', title: 'Một bản dịch sống được trong tiếng Việt', excerpt: 'Dịch văn chương là lựa chọn nhịp điệu, giọng nói và khoảng im lặng, không chỉ thay từ này bằng từ khác.', category: 'Nghệ thuật dịch thuật', authorName: 'Trần Minh Thư', readTimeMinutes: 4, coverImage: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=85', isFeatured: false, featuredBookSlugs: ['pride-and-prejudice','norwegian-wood'], publishedAt: new Date('2026-12-04T08:00:00.000Z'), content: 'Người đọc thường chỉ nhìn thấy bản dịch cuối cùng, không thấy những lần người dịch thử một câu theo nhiều cách. Thành ngữ tự nhiên ở ngôn ngữ nguồn có thể trở nên xa lạ nếu chuyển nguyên xi; câu quá trơn tru đôi khi làm mất nét riêng của tác giả.\n\nVới văn chương, nhịp điệu cũng mang nghĩa. Câu ngắn có thể làm đối thoại căng thẳng; cấu trúc dài có thể tạo cảm giác hồi tưởng. Người dịch vừa trung thành với hình thức, vừa giúp độc giả bước vào câu chuyện mà không liên tục vấp phải dấu vết chuyển ngữ.\n\nĐiều đó đòi hỏi đọc đi đọc lại, tra cứu bối cảnh và chấp nhận rằng không có phương án hoàn hảo. Bản dịch tốt không xóa bỏ khác biệt văn hóa, mà giúp ta cảm nhận khác biệt ấy bằng một ngôn ngữ mới.' },
  { slug: 'dune-sinh-thai-va-quyen-luc', title: 'Dune: sinh thái, quyền lực và câu hỏi về người hùng', excerpt: 'Đằng sau cuộc phiêu lưu trên Arrakis là thế giới được cấu thành từ tài nguyên, niềm tin và lựa chọn chính trị.', category: 'Điểm sách & Phê bình', authorName: 'Đỗ Quang Huy', readTimeMinutes: 5, coverImage: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=1200&q=85', isFeatured: false, featuredBookSlugs: ['dune-frank-herbert','the-three-body-problem'], publishedAt: new Date('2026-12-02T08:00:00.000Z'), content: 'Dune mở ra bằng cuộc chuyển giao quyền lực, nhưng sức sống của tiểu thuyết nằm ở cách mọi yếu tố liên kết. Nước quý hiếm định hình phong tục; gia vị chi phối thương mại; địa hình khắc nghiệt tạo ra tri thức sinh tồn của người Fremen.\n\nPaul Atreides được đặt vào trung tâm của lời tiên tri và kỳ vọng. Tuy vậy, tác phẩm khiến người đọc tự hỏi điều gì xảy ra khi cộng đồng gửi gắm tương lai vào hình tượng người cứu thế. Tầm nhìn xa không đồng nghĩa với khả năng kiểm soát mọi hệ quả.\n\nMôi trường ở Arrakis không phải phông nền trang trí mà tác động đến cơ thể, lối sống và quyền lực. Cuộc tranh giành tài nguyên vì thế gợi nhiều câu hỏi với độc giả hiện đại. Đọc Dune như phiêu lưu đã hấp dẫn; đọc nó như tiểu thuyết về hệ thống và quyền lực lại mở thêm một lớp suy ngẫm.' },
  { slug: 'agatha-christie-va-can-phong-kin', title: 'Agatha Christie: nghệ thuật sắp đặt một căn phòng kín', excerpt: 'Từ đoàn tàu đến hòn đảo, không gian giới hạn biến từng lời khai thành một phần của câu đố.', category: 'Phỏng vấn tác giả', authorName: 'Lê Hoài Nam', readTimeMinutes: 4, coverImage: 'https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=1200&q=85', isFeatured: false, featuredBookSlugs: ['murder-on-the-orient-express','and-then-there-were-none'], publishedAt: new Date('2026-11-29T08:00:00.000Z'), content: 'Một vụ án hấp dẫn không chỉ cần câu hỏi ai là thủ phạm. Nó cần cấu trúc giúp độc giả có đủ dữ kiện để suy luận nhưng chưa nhìn thấy toàn bộ bức tranh. Agatha Christie thường đạt điều đó bằng cách giới hạn không gian và nhóm nhân vật.\n\nTrong chuyến tàu mắc kẹt hay căn nhà biệt lập, mọi lời khai đều có trọng lượng. Một giờ giấc không khớp, vật dụng đặt sai chỗ hoặc cách nhân vật né câu hỏi có thể đổi giả thuyết. Poirot quan sát không chỉ bằng chứng mà cả cách con người kể lại bằng chứng.\n\nĐọc lại các tiểu thuyết của Christie có thể là trò chơi công bằng giữa tác giả và độc giả. Hãy ghi lại nghi phạm, động cơ và cơ hội trước khi xem lời giải. Niềm vui khám phá cấu trúc là điều khiến người đọc muốn quay lại.' },
  { slug: 'nhat-ky-anne-frank-va-ky-uc', title: 'Nhật ký Anne Frank: ký ức cá nhân giữa lịch sử lớn', excerpt: 'Một cuốn nhật ký riêng tư trở thành chứng tích về tuổi trẻ, nỗi sợ và phẩm giá trong thời chiến.', category: 'Lịch sử & Tư tưởng', authorName: 'Nguyễn Hà Vy', readTimeMinutes: 5, coverImage: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=85', isFeatured: false, featuredBookSlugs: ['the-diary-of-a-young-girl','long-walk-to-freedom'], publishedAt: new Date('2026-11-25T08:00:00.000Z'), content: 'Nhật ký của Anne Frank được viết trong nơi ẩn náu nhỏ bé, nơi nhịp sống bị giới hạn bởi im lặng và nguy hiểm. Những trang viết ghi lại tin tức bên ngoài, đồng thời lưu giữ biến chuyển riêng của một thiếu nữ đang lớn lên.\n\nKhi đọc tác phẩm như tư liệu lịch sử, cần nhớ đây trước hết là tiếng nói của một cá nhân. Suy nghĩ về gia đình, tình bạn và tương lai khiến lịch sử hiện diện trong bữa ăn, căn phòng và nỗi lo thường nhật.\n\nKý ức cá nhân không thay thế việc nghiên cứu lịch sử, nhưng giúp ta hiểu hậu quả của bạo lực đối với đời sống con người. Cuốn nhật ký nhắc rằng lưu giữ lời kể có ý nghĩa và người đọc cần tìm hiểu bối cảnh để lắng nghe những con người từng bị lịch sử tước mất cơ hội kể chuyện.' },
  { slug: 'doc-sapiens-voi-tinh-than-phan-bien', title: 'Đọc Sapiens với sự tò mò và tinh thần phản biện', excerpt: 'Một chuyến đi rộng qua lịch sử loài người cũng là lời mời kiểm tra cách các câu chuyện lớn được hình thành.', category: 'Lịch sử & Tư tưởng', authorName: 'Ban biên tập BookStores', readTimeMinutes: 5, coverImage: 'https://images.unsplash.com/photo-1461360370896-922624d12aa1?auto=format&fit=crop&w=1200&q=85', isFeatured: false, featuredBookSlugs: ['sapiens-luoc-su-loai-nguoi','homo-deus-luoc-su-tuong-lai'], publishedAt: new Date('2026-11-21T08:00:00.000Z'), content: 'Sapiens hấp dẫn vì kết nối nhiều giai đoạn lịch sử trong một mạch kể dễ theo dõi. Harari đưa ra các khái niệm rộng về hợp tác, tín ngưỡng, tiền tệ và thể chế. Cách tổng hợp ấy khơi gợi câu hỏi, đồng thời nhắc độc giả phân biệt dữ kiện, diễn giải và tranh luận học thuật.\n\nMột cách đọc hữu ích là dừng ở những khẳng định bao quát và hỏi bằng chứng nào đang được dùng, góc nhìn nào có thể bổ sung, và những ngoại lệ nào chưa xuất hiện. Tò mò không làm giảm giá trị cuốn sách; nó giúp việc đọc chủ động hơn.\n\nKhi đọc cùng các nguồn khác, ta thấy lịch sử không phải một đường thẳng duy nhất. Một cuốn sách phổ thông có thể mở cánh cửa đầu tiên, còn việc kiểm tra sâu hơn làm bức tranh nhiều chiều hơn. Giá trị lớn có thể nằm ở những câu hỏi khiến ta muốn tiếp tục tìm hiểu.' },
]

async function main() {
  const categoryIds = new Map<string, string>()
  for (const category of categories) {
    const row = await prisma.category.upsert({ where: { slug: category.slug }, update: { ...category, active: true }, create: category, select: { id: true } })
    categoryIds.set(category.slug, row.id)
  }
  const bookRows = new Map<string, { id: string; title: string; author: string; coverUrl: string; priceVnd: number }>()
  for (const [category, slug, title, author, publisher, isbn, publishedYear, language, format, priceVnd, stock, description] of books) {
    const categoryId = categoryIds.get(category)
    if (!categoryId) throw new Error('Missing category ' + category)
    const coverUrl = 'https://covers.openlibrary.org/b/isbn/' + isbn + '-L.jpg'
    const row = await prisma.book.upsert({
      where: { slug },
      update: { categoryId, title, author, publisher, isbn, publishedYear, language, format, priceVnd, stock, description, coverUrl, active: true, featured: false },
      create: { categoryId, slug, title, author, publisher, isbn, publishedYear, language, format, priceVnd, stock, description, coverUrl },
      select: { id: true, slug: true, title: true, author: true, coverUrl: true, priceVnd: true },
    })
    bookRows.set(slug, { id: row.id, title: row.title, author: row.author, coverUrl: row.coverUrl!, priceVnd: row.priceVnd })
  }
  const readerRows = new Map<string, { id: string; fullName: string }>()
  for (const reader of readers) {
    const row = await prisma.user.upsert({ where: { email: reader.email }, update: { fullName: reader.fullName, role: UserRole.CUSTOMER, isActive: true }, create: { ...reader, role: UserRole.CUSTOMER }, select: { id: true, email: true, fullName: true } })
    readerRows.set(row.email, { id: row.id, fullName: row.fullName })
  }
  for (const [index, [slug, readerIndex, rating, comment]] of reviews.entries()) {
    const book = bookRows.get(slug)
    const reader = readerRows.get(readers[readerIndex]!.email)
    if (!book || !reader) throw new Error('Missing sample review relation for ' + slug)
    const orderNumber = 'LIT-DEMO-' + String(index + 1).padStart(3, '0')
    await prisma.order.upsert({
      where: { orderNumber },
      update: { status: OrderStatus.DELIVERED, paymentStatus: PaymentStatus.PAID },
      create: {
        orderNumber, userId: reader.id, status: OrderStatus.DELIVERED, paymentStatus: PaymentStatus.PAID,
        paymentMethod: PaymentMethod.COD, subtotalVnd: book.priceVnd, shippingVnd: 0, totalVnd: book.priceVnd,
        recipient: reader.fullName, phone: '0900000000', province: 'Hà Nội', district: 'Ba Đình', ward: 'Điện Biên', street: '1 Phố Sách',
        items: { create: { bookId: book.id, titleSnapshot: book.title, authorSnapshot: book.author, coverSnapshot: book.coverUrl, priceVnd: book.priceVnd, quantity: 1 } },
      },
    })
    await prisma.review.upsert({ where: { bookId_userId: { bookId: book.id, userId: reader.id } }, update: { rating, comment }, create: { bookId: book.id, userId: reader.id, rating, comment } })
  }
  for (const post of editorial) await prisma.editorialPost.upsert({ where: { slug: post.slug }, update: post, create: post })
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD
  if (email && password) {
    if (password.length < 12) throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters.')
    const passwordHash = await bcrypt.hash(password, 12)
    await prisma.user.upsert({ where: { email }, update: { role: UserRole.ADMIN, passwordHash, isActive: true }, create: { email, fullName: 'BookStores Admin', passwordHash, role: UserRole.ADMIN } })
    console.info('Seeded admin account for ' + email)
  } else console.info('Skipped admin bootstrap. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD to create it.')
  console.info('Seeded ' + categories.length + ' categories, ' + books.length + ' books, ' + reviews.length + ' reviews, and ' + editorial.length + ' editorial posts.')
}
main().catch((error) => { console.error(error); process.exitCode = 1 }).finally(async () => { await prisma.$disconnect() })


import { ArrowLeft, ArrowRight, BookOpen, PackageCheck, RefreshCw, ScrollText } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

const policies = {
  '/shipping-policy': {
    eyebrow: 'Thông tin mua hàng', title: 'Chính sách vận chuyển', intro: 'Mỗi cuốn sách được gói cẩn thận để hành trình từ hiệu sách đến tay bạn luôn trọn vẹn.', icon: PackageCheck,
    sections: [
      ['Thời gian giao hàng', 'Đơn hàng được xác nhận và chuẩn bị trong 1–2 ngày làm việc. Thời gian vận chuyển dự kiến từ 2–5 ngày làm việc tùy khu vực; các địa chỉ ngoài trung tâm có thể cần thêm thời gian.'],
      ['Phí vận chuyển', 'Phí giao hàng được hiển thị rõ ở bước thanh toán trước khi bạn xác nhận đơn. Đơn hàng từ 500.000 ₫ được miễn phí vận chuyển theo ưu đãi hiện hành của hiệu sách.'],
      ['Theo dõi đơn hàng', 'Bạn có thể xem trạng thái xử lý trong mục Tài khoản → Đơn hàng. Nếu thông tin giao hàng cần điều chỉnh, vui lòng liên hệ hiệu sách sớm nhất có thể.'],
    ],
  },
  '/return-policy': {
    eyebrow: 'Đọc sách an tâm', title: 'Chính sách đổi trả', intro: 'Chúng tôi muốn cuốn sách đến tay bạn trong tình trạng tốt và đúng như lựa chọn ban đầu.', icon: RefreshCw,
    sections: [
      ['Trường hợp được hỗ trợ', 'Hiệu sách tiếp nhận yêu cầu nếu sách bị lỗi in ấn, hư hỏng trong quá trình vận chuyển hoặc sản phẩm nhận được không đúng với đơn hàng. Vui lòng giữ nguyên tình trạng sản phẩm và bao bì khi gửi yêu cầu.'],
      ['Thời hạn gửi yêu cầu', 'Bạn có thể gửi yêu cầu trong vòng 7 ngày kể từ ngày nhận hàng. Hãy kèm mã đơn hàng và hình ảnh tình trạng sách để chúng tôi kiểm tra và hướng dẫn đổi sản phẩm hoặc phương án phù hợp.'],
      ['Cách liên hệ', 'Gửi thông tin qua trang Liên hệ hoặc email hỗ trợ được công bố trên website. Hiệu sách sẽ phản hồi trong giờ làm việc và thống nhất phương án xử lý trước khi bạn gửi sách lại.'],
    ],
  },
  '/terms': {
    eyebrow: 'Sử dụng website', title: 'Điều khoản dịch vụ', intro: 'Các điều khoản dưới đây giúp việc tham khảo, đặt mua và trao đổi về sách được rõ ràng cho mọi độc giả.', icon: ScrollText,
    sections: [
      ['Thông tin sản phẩm', 'Hiệu sách cố gắng trình bày chính xác tên sách, tác giả, nhà xuất bản, giá bán và tình trạng còn hàng. Giá và khả năng cung ứng có thể được cập nhật; tổng tiền áp dụng là thông tin hiển thị tại bước xác nhận đơn hàng.'],
      ['Tài khoản và đơn hàng', 'Bạn chịu trách nhiệm giữ an toàn thông tin đăng nhập và cung cấp thông tin nhận hàng chính xác. Vui lòng kiểm tra lại đơn hàng trước khi xác nhận; các yêu cầu thay đổi sau đó cần được hiệu sách tiếp nhận và xác nhận.'],
      ['Nội dung và quyền sử dụng', 'Nội dung giới thiệu, hình ảnh và bài viết trên website phục vụ việc tham khảo và mua sắm sách. Việc sao chép hoặc sử dụng lại nội dung cần tôn trọng quyền của tác giả, nhà xuất bản và chủ sở hữu tương ứng.'],
      ['Cập nhật điều khoản', 'Điều khoản có thể được điều chỉnh để phản ánh cách thức hoạt động của hiệu sách. Phiên bản đang hiển thị trên trang này là phiên bản áp dụng khi bạn sử dụng website.'],
    ],
  },
} as const

export function PolicyPage() {
  const { pathname } = useLocation()
  const policy = policies[pathname as keyof typeof policies] ?? policies['/terms']
  const Icon = policy.icon
  return <main className="mx-auto min-h-[60vh] max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
    <Link to="/" className="inline-flex min-h-10 items-center gap-2 text-sm text-muted transition-colors hover:text-primary"><ArrowLeft size={16}/>Về trang chủ</Link>
    <header className="relative mt-8 overflow-hidden border border-border bg-card px-6 py-10 sm:px-12 sm:py-14 rounded-xl"><div className="absolute right-4 top-0 h-full w-1/3 bg-[linear-gradient(135deg,transparent_49.5%,#e7dcc8_50%)] opacity-70"/><div className="relative max-w-2xl"><div className="mb-5 grid size-11 place-items-center border border-[#d6c7b2] text-primary rounded-xl"><Icon size={20}/></div><p className="text-[10px] font-semibold uppercase tracking-[.22em] text-primary">{policy.eyebrow}</p><h1 className="mt-3 text-4xl leading-tight sm:text-5xl">{policy.title}</h1><p className="mt-5 max-w-xl text-sm leading-7 text-muted sm:text-base">{policy.intro}</p></div></header>
    <div className="mx-auto max-w-3xl divide-y divide-border px-1">{policy.sections.map(([title, content], index) => <section key={title} className="grid gap-3 py-7 sm:grid-cols-[72px_1fr] sm:gap-6"><p className="font-display text-2xl text-primary/70">0{index + 1}</p><div><h2 className="text-2xl">{title}</h2><p className="mt-3 text-sm leading-7 text-muted">{content}</p></div></section>)}</div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6"><Link to="/contact" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover">Cần hỗ trợ? Liên hệ hiệu sách <ArrowRight size={16}/></Link><Link to="/books" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-primary"><BookOpen size={16}/>Khám phá tủ sách</Link></div>
  </main>
}

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { checkDoorSwingClearance, verifyRoomBudgets } from '../scene/roomLayout';

interface BlueprintModalProps {
  open: boolean;
  onClose: () => void;
}

export function BlueprintModal({ open, onClose }: BlueprintModalProps) {
  const [tab, setTab] = useState<'updated' | 'reference'>('updated');
  const clearance = checkDoorSwingClearance();
  const budgets = verifyRoomBudgets();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bản vẽ mặt bằng 2D và ảnh tham chiếu"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#1b1a18] text-[#f5f2ec] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-4">
            <h2 className="text-base font-semibold text-white">Mặt bằng bố trí 3,2 × 4,2m</h2>
            <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
              <button
                type="button"
                onClick={() => setTab('updated')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'updated'
                    ? 'bg-[#d4a96a] text-[#171512]'
                    : 'text-[#d1cbc0] hover:text-white'
                }`}
              >
                Mặt bằng thiết kế mới
              </button>
              <button
                type="button"
                onClick={() => setTab('reference')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'reference'
                    ? 'bg-[#d4a96a] text-[#171512]'
                    : 'text-[#d1cbc0] hover:text-white'
                }`}
              >
                Ảnh tham chiếu đã gửi
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bản vẽ"
            className="rounded-lg p-1.5 text-[#bdb6aa] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          {tab === 'updated' ? (
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[1fr_275px]">
              {/* Updated 2D SVG Floor Plan reflecting ALL user requests */}
              <div className="flex items-center justify-center rounded-lg border border-white/10 bg-[#efece3] p-4 text-[#1d1c1a]">
                <svg
                  viewBox="0 0 470 545"
                  className="h-auto w-full max-w-[395px]"
                  role="img"
                  aria-label="Mặt bằng phòng 3.2m x 4.2m phong cách sang trọng với giường nâng 1m8x2m đầu giường thấp, bàn trang điểm 0.86m, góc PC kê thảm, tủ Alu lùa và cửa nhôm Xingfa"
                >
                  {/* Scale: 1m = 100px; Room x: 70..390 (320px), y: 55..475 (420px) */}
                  {/* Large-format Greige Porcelain Tiles */}
                  <rect x="70" y="55" width="320" height="420" fill="#c7c1b7" />
                  <defs>
                    <pattern id="greigeGrid" width="60" height="60" patternUnits="userSpaceOnUse">
                      <rect width="60" height="60" fill="none" stroke="#aaa399" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect x="70" y="55" width="320" height="420" fill="url(#greigeGrid)" opacity="0.7" />

                  {/* STEP 1 (Bậc dưới bo cong rộng hơn): x:70..290, y:55..263 (notch starts at x=138 for large vanity!) */}
                  <path
                    d="M 70 55 L 290 55 L 290 245 Q 290 263 272 263 L 152 263 Q 138 263 138 249 L 138 237 L 70 237 Z"
                    fill="#c4ae94"
                    stroke="#6b5640"
                    strokeWidth="1.4"
                  />
                  <text x="216" y="253" textAnchor="middle" fontSize="9" fontWeight="600" fill="#3a2f24">
                    Bậc 1 bo cong + Ngăn kéo âm
                  </text>

                  {/* STEP 2 (Giường King 1m8 x 2m nâng piston thủy lực + Đầu giường L thấp) */}
                  <path
                    d="M 70 55 L 272 55 L 272 221 Q 272 237 256 237 L 70 237 Z"
                    fill="#f3eee5"
                    stroke="#6e5a44"
                    strokeWidth="1.5"
                  />
                  {/* Low L-Shaped Boucle + Brass Headboard Indicator */}
                  <rect x="70" y="55" width="8" height="182" fill="#8c7256" />
                  <rect x="70" y="55" width="202" height="8" fill="#8c7256" />
                  <rect x="84" y="72" width="36" height="70" rx="6" fill="#ffffff" stroke="#a69783" strokeWidth="1" />
                  <rect x="84" y="154" width="36" height="70" rx="6" fill="#ffffff" stroke="#a69783" strokeWidth="1" />
                  <rect x="218" y="65" width="44" height="164" fill="#b6a796" opacity="0.72" />
                  <text x="192" y="138" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1e1b18">
                    Giường nâng 1m8 × 2m
                  </text>
                  <text x="192" y="155" textAnchor="middle" fontSize="9.5" fill="#5a5147">
                    Đầu giường thấp 1,08m · Piston nâng
                  </text>

                  {/* ENLARGED QUIET-LUXURY VANITY TABLE (x:70..128, y:239..325 = 0.86m wide!) + Boucle Stool */}
                  <path
                    d="M 70 239 L 112 239 Q 128 239 128 255 L 128 324 L 70 324 Z"
                    fill="#f1eae0"
                    stroke="#b39262"
                    strokeWidth="1.6"
                  />
                  <circle cx="115" cy="282" r="16" fill="#f7f3eb" stroke="#b39262" strokeWidth="1.3" />
                  <text x="98" y="285" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#5c4932">
                    TĐ 0,86m
                  </text>

                  {/* PLUSH WOVEN AREA RUG UNDER PC DESK & CHAIR (x:118..282, y:321..469) */}
                  <rect
                    x="118"
                    y="321"
                    width="164"
                    height="148"
                    rx="4"
                    fill="#a89e92"
                    fillOpacity="0.62"
                    stroke="#6f675d"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                  <text x="242" y="337" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#463f38">
                    Thảm trải sàn PC
                  </text>

                  {/* CONTAINED PRO-GAMER ROUNDED L-SHAPED DESK (x:70..132, y:325..475 + South return x:132..242, y:419..475) */}
                  <path
                    d="M 70 325 L 128 325 Q 132 325 132 329 L 132 405 Q 132 419 146 419 L 218 419 Q 242 419 242 443 L 242 475 L 70 475 Z"
                    fill="#2b2e36"
                    stroke="#0891b2"
                    strokeWidth="1.6"
                  />
                  {/* Triple Monitors & Glass PC Tower */}
                  <line x1="91" y1="340" x2="87" y2="374" stroke="#22d3ee" strokeWidth="3" />
                  <line x1="87" y1="378" x2="87" y2="418" stroke="#22d3ee" strokeWidth="3.4" />
                  <line x1="87" y1="422" x2="91" y2="454" stroke="#a855f7" strokeWidth="3" />
                  <rect x="155" y="434" width="44" height="25" rx="3" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.2" />
                  {/* Gaming Chair on Rug */}
                  <rect x="158" y="370" width="44" height="44" rx="10" fill="#1e222b" stroke="#22d3ee" strokeWidth="1.5" />

                  <text x="196" y="357" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
                    Góc PC Gaming
                  </text>

                  {/* SOUTH WALL ACOUSTIC INSTRUMENT RACK & GUITAR AMP (x:140..300 along South wall!) */}
                  <rect x="140" y="466" width="160" height="9" fill="#6b513b" stroke="#b39262" strokeWidth="1" />
                  <rect x="247" y="446" width="36" height="22" rx="2" fill="#1f2126" stroke="#c5a059" strokeWidth="1.2" />
                  <text x="265" y="440" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#5c4632">
                    Giàn nhạc cụ
                  </text>

                  {/* BRUSHED-ALU SLIDING-DOOR MAIN WARDROBE (x:334..390 = 0.56m deep, y:55..291) + CURVED SHELVES */}
                  <rect x="334" y="55" width="56" height="236" fill="#d0d2d5" stroke="#2a2b2e" strokeWidth="1.6" />
                  <line x1="337" y1="58" x2="337" y2="176" stroke="#a8844c" strokeWidth="3" />
                  <line x1="342" y1="170" x2="342" y2="288" stroke="#242529" strokeWidth="3" />

                  {/* Curved Outer Corner Shelving Unit */}
                  <path
                    d="M 390 291 L 334 291 Q 334 331 390 331 Z"
                    fill="#bcbfc4"
                    stroke="#2a2b2e"
                    strokeWidth="1.5"
                  />
                  <text
                    x="364"
                    y="174"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    fill="#18191c"
                    transform="rotate(-90 364 174)"
                  >
                    Tủ Alu cửa lùa 0,56m
                  </text>
                  <text x="322" y="316" textAnchor="end" fontSize="9.5" fontWeight="600" fill="#3b3630">
                    Kệ bo góc
                  </text>

                  {/* Walkway gap between Step 1 & Alu Sliding Wardrobe */}
                  <line x1="292" y1="150" x2="332" y2="150" stroke="#9e763a" strokeWidth="1.3" />
                  <text x="312" y="143" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#87632d">
                    0,44m
                  </text>

                  {/* Structural Jotun 1001 Walls */}
                  <rect x="58" y="43" width="344" height="12" fill="#52525b" />
                  <rect x="58" y="43" width="12" height="444" fill="#52525b" />
                  <rect x="58" y="475" width="344" height="12" fill="#52525b" />
                  <rect x="390" y="43" width="12" height="327" fill="#52525b" />
                  <rect x="390" y="465" width="12" height="22" fill="#52525b" />

                  {/* Acoustic Corner Bass Trap (SW) */}
                  <polygon points="70,475 94,475 70,451" fill="#18181b" />

                  {/* Relocated Xingfa Aluminum Glass Door & Swing Arc on East 4.2m Wall */}
                  <path
                    d="M 388 375 A 86 86 0 0 0 302 461"
                    fill="rgba(212, 169, 106, 0.22)"
                    stroke="#8f6b32"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <line x1="388" y1="461" x2="302" y2="461" stroke="#36393f" strokeWidth="4.5" strokeLinecap="round" />
                  <circle cx="388" cy="461" r="3.5" fill="#8f6b32" />
                  <text x="348" y="446" textAnchor="middle" fontSize="10" fontWeight="700" fill="#5c431c">
                    Cửa Xingfa
                  </text>

                  {/* Outer Dimension Labels */}
                  <text x="230" y="28" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1f1e1c">
                    3,2m (Tường Jotun 1001)
                  </text>
                  <text
                    x="434"
                    y="265"
                    textAnchor="middle"
                    fontSize="12.5"
                    fontWeight="700"
                    fill="#7c5d2c"
                    transform="rotate(90 434 265)"
                  >
                    Tường 4,2m (Tủ Alu lùa + Cửa Xingfa)
                  </text>
                  <text
                    x="28"
                    y="146"
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="600"
                    fill="#38342f"
                    transform="rotate(-90 28 146)"
                  >
                    1,82m (Giường 1m8)
                  </text>
                  <text
                    x="28"
                    y="282"
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill="#7c5d2c"
                    transform="rotate(-90 28 282)"
                  >
                    0,86m (Bàn TĐ)
                  </text>
                  <text
                    x="28"
                    y="400"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#38342f"
                    transform="rotate(-90 28 400)"
                  >
                    1,50m (Góc PC)
                  </text>
                  <text x="198" y="514" textAnchor="middle" fontSize="11" fontWeight="600" fill="#38342f">
                    Góc PC kê thảm + Giàn treo nhạc cụ
                  </text>
                </svg>
              </div>

              {/* Redesign Summary Specs */}
              <div className="space-y-3.5 text-sm">
                <div>
                  <h3 className="text-xs font-semibold text-[#d4a96a]">1. Phòng ngủ Sang trọng & Đầu giường thấp</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#d7d1c7]">
                    Tổng thể phòng thiết kế tinh tế với sàn gạch Greige, tường Jotun 1001, chăn ga linen kem – cashmere và nẹp đồng champagne. Ốp đầu giường chữ L hạ thấp tinh gọn (cao 1,08m), giữ nguyên bục 2 bậc bo cong nâng piston thủy lực cho giường 1m8×2m.
                  </p>
                </div>

                <div className="border-t border-white/10 pt-3">
                  <h3 className="text-xs font-semibold text-[#d4a96a]">2. Bàn trang điểm mở rộng 0,86m & Góc PC kê thảm</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#d7d1c7]">
                    Bàn trang điểm rộng 0,86m tách biệt hoàn toàn với mặt đá kem, ngăn kéo nan sọc, gương bầu dục viền đồng LED hắt và đôn bouclé. Phong cách gaming chỉ tập trung gọn tại góc PC chữ L kê trên tấm thảm dệt cao cấp.
                  </p>
                </div>

                <div className="border-t border-white/10 pt-3">
                  <h3 className="text-xs font-semibold text-[#d4a96a]">3. Cửa nhôm Xingfa, Tủ Alu lùa & Cách âm</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#d7d1c7]">
                    Cửa ra vào góc tường 4,2m là cửa nhôm Xingfa hệ 55 màu xám ghi kính hộp cách âm chia đố, đi kèm gioăng EPDM và thanh chặn chân cửa. Tủ quần áo tấm Alu 2 cánh lùa kèm kệ bo góc ngoài.
                  </p>
                </div>

                <div className="border-t border-white/10 pt-3">
                  <h3 className="text-xs font-semibold text-[#d4a96a]">Kiểm tra khoảng thoáng</h3>
                  <dl className="mt-2 space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#a8a196]">Chiều rộng bàn trang điểm</dt>
                      <dd className="font-mono-num text-[#f5f2ec]">
                        {Math.round(budgets.vanityWidth * 100)} cm (mở rộng)
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#a8a196]">Cửa Xingfa cách bàn PC</dt>
                      <dd className="font-mono-num text-[#f5f2ec]">
                        +{Math.round(clearance.minSouthDeskGap * 100)} cm
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#a8a196]">Lối đi trước tủ lùa Alu</dt>
                      <dd className="font-mono-num text-[#f5f2ec]">
                        {Math.round(budgets.step1ToWardrobeFloorGap * 100)} cm (không vướng cánh)
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <figure className="space-y-1.5">
                <div className="overflow-hidden rounded-lg border border-white/10 bg-[#252320]">
                  <img
                    src="/assets/aistudio/file_000000003c2881fa86a137247a19b0bc_fc25c6f0.png"
                    alt="Mẫu tham chiếu góc PC chữ L"
                    referrerPolicy="no-referrer"
                    className="h-56 w-full object-cover"
                  />
                </div>
                <figcaption className="text-xs text-[#b8b1a6]">
                  Mẫu tham chiếu góc bàn PC chữ L và 3 màn hình
                </figcaption>
              </figure>
              <figure className="space-y-1.5">
                <div className="overflow-hidden rounded-lg border border-white/10 bg-[#252320]">
                  <img
                    src="/assets/aistudio/IMG_20261103_131842_04aa990d.jpg"
                    alt="Ảnh thực tế trần thạch cao giật cấp bo cong, 3 thanh LED và cửa gió tròn"
                    referrerPolicy="no-referrer"
                    className="h-56 w-full object-cover"
                  />
                </div>
                <figcaption className="text-xs text-[#b8b1a6]">
                  Ảnh thực tế trần thạch cao giật cấp bo cong, cửa gió tròn và 3 thanh LED
                </figcaption>
              </figure>
              <figure className="space-y-1.5">
                <div className="overflow-hidden rounded-lg border border-white/10 bg-[#252320]">
                  <img
                    src="/assets/aistudio/Screenshot_2026-11-30-18-52-27-162_com.brave.browser-edit_138431f2.jpg"
                    alt="Ghi chú bỏ vị trí tủ quần áo phía tường 3m2"
                    referrerPolicy="no-referrer"
                    className="h-56 w-full object-contain bg-[#141311]"
                  />
                </div>
                <figcaption className="text-xs text-[#b8b1a6]">
                  Ghi chú đánh dấu X bỏ tủ quần áo cũ ở đáy tường 3,2m
                </figcaption>
              </figure>
              <figure className="space-y-1.5">
                <div className="overflow-hidden rounded-lg border border-white/10 bg-[#252320]">
                  <img
                    src="/assets/aistudio/1796021730858_e8f79991.png"
                    alt="Mặt bằng kích thước gốc 3.2m x 4.2m"
                    referrerPolicy="no-referrer"
                    className="h-56 w-full object-contain bg-white"
                  />
                </div>
                <figcaption className="text-xs text-[#b8b1a6]">
                  Kích thước gốc phòng 3,2m × 4,2m
                </figcaption>
              </figure>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

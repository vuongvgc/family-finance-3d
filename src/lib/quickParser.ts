import type {
  MemberId,
  PaymentMethod,
  TransactionType,
  ZoneId,
} from '../types/finance';

export interface ParsedQuickEntry {
  tx_type?: TransactionType;
  payment_method?: PaymentMethod;
  member_id?: MemberId;
  zone?: ZoneId;
  category?: string;
  amount?: number;
  note: string;
}

/**
 * Offline Vietnamese 1-line expense/income parser (0 API cost).
 * Examples:
 * - "cafe sáng 45k" -> home / daily_meals / 45,000
 * - "đổ xăng ô tô 900k thẻ" -> car / car_fuel / 900,000 / credit_card
 * - "mua sữa winie 650k" -> winie / shopping / shop_winie / 650,000
 * - "lương chồng 25tr" -> income / chong / salary / 25,000,000
 */
export function parseVietnameseQuickEntry(raw: string): ParsedQuickEntry | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  const result: ParsedQuickEntry = { note: trimmed };

  // Normalize common spoken Vietnamese "rưỡi" (e.g. "1 triệu rưỡi" -> "1.5tr", "50k rưỡi")
  const normalized = trimmed
    .replace(/(\d+)\s*(tr|triệu|trieu)\s*rưỡi/gi, '$1.5tr')
    .replace(/(\d+)\s*(k|ngàn|nghìn|nghin)\s*rưỡi/gi, '$1.5k');

  // 1. Parse amount: supports "1.5tr", "1,5tr", "25tr", "45k", "900k", "250.000", "250000"
  const amountRegex = /(\d+(?:[.,]\d+)?)\s*(tr|triệu|trieu|m|k|ngàn|nghin|nghìn|đ|d)?\b/gi;
  let matchedAmountStr = '';
  let bestAmount = 0;

  for (const match of normalized.matchAll(amountRegex)) {
    const numRaw = match[1];
    const unit = (match[2] || '').toLowerCase();
    let val = 0;

    if (unit === 'tr' || unit === 'triệu' || unit === 'trieu' || unit === 'm') {
      val = Math.round(parseFloat(numRaw.replace(',', '.')) * 1_000_000);
    } else if (unit === 'k' || unit === 'ngàn' || unit === 'nghin' || unit === 'nghìn') {
      val = Math.round(parseFloat(numRaw.replace(',', '.')) * 1_000);
    } else {
      const digits = numRaw.replace(/[.,]/g, '');
      const parsed = Number(digits);
      if (parsed >= 1000) val = parsed;
    }

    if (val > bestAmount) {
      bestAmount = val;
      matchedAmountStr = match[0];
    }
  }

  if (bestAmount > 0) {
    result.amount = bestAmount;
  }

  // 2. Payment method
  if (/(thẻ|the tin dung|tín dụng|credit|quẹt thẻ|quet the)/i.test(lower)) {
    result.payment_method = 'credit_card';
  }

  // 3. Family member detection
  if (/(cả nhà|ca nha|gia đình|gia dinh|chi chung|tiền chung|chung)/i.test(lower)) {
    result.member_id = 'family';
  } else if (/(winie|winnie|bé|con gái|con trai)/i.test(lower)) {
    result.member_id = 'winie';
  } else if (/(ngoại|bà ngoại|ông ngoại)/i.test(lower)) {
    result.member_id = 'ngoai';
  } else if (/(nội|bà nội|ông nội)/i.test(lower)) {
    result.member_id = 'noi';
  } else if (/(vợ|mẹ)/i.test(lower)) {
    result.member_id = 'vo';
  } else if (/(chồng|ba|bố)/i.test(lower)) {
    result.member_id = 'chong';
  }

  // 4. Income detection
  if (/(lương|luong|thưởng|thuong|hoa hồng|freelance|thu nhập|cổ tức)/i.test(lower)) {
    result.tx_type = 'income';
    if (/(lương|luong)/i.test(lower)) result.category = 'salary';
    else if (/(thưởng|thuong|hoa hồng)/i.test(lower)) result.category = 'bonus';
    else result.category = 'side_income';
  } else {
    result.tx_type = 'expense';

    // 5. Expense zone & category detection
    if (/(ô tô|o to|oto|xe hơi|xe hoi|vetc|epass|đăng kiểm)/i.test(lower)) {
      result.zone = 'car';
      if (/(xăng|xang)/i.test(lower)) result.category = 'car_fuel';
      else if (/(rửa|bảo dưỡng|nhớt|sửa)/i.test(lower)) result.category = 'car_maintenance';
      else result.category = 'car_other';
    } else if (/(xe máy|xe may|tay ga|vespa|vá vỏ|thay nhớt)/i.test(lower)) {
      result.zone = 'motorbike';
      if (/(xăng|xang)/i.test(lower)) result.category = 'bike_fuel';
      else if (/(nhớt|sửa|rửa|vá)/i.test(lower)) result.category = 'bike_maintenance';
      else result.category = 'bike_other';
    } else if (/(xăng|xang)/i.test(lower)) {
      // Heuristic: >= 300k xăng is usually car, < 300k is motorbike
      if (bestAmount >= 300_000) {
        result.zone = 'car';
        result.category = 'car_fuel';
      } else {
        result.zone = 'motorbike';
        result.category = 'bike_fuel';
      }
    } else if (/(tiết kiệm|heo đất|quỹ dự phòng|gửi tiết kiệm)/i.test(lower)) {
      result.zone = 'home';
      result.category = 'savings';
    } else if (/(trả góp|nợ|vay|ngân hàng)/i.test(lower)) {
      result.zone = 'home';
      result.category = 'debt';
    } else if (/(tiền điện|tiền nước|điện nước|wifi|internet|mạng|phí quản lý|tiền rác)/i.test(lower)) {
      result.zone = 'home';
      result.category = 'utilities';
      if (!result.member_id) result.member_id = 'family';
    } else if (/(nhậu|bia|bạn bè|tụ tập|giao lưu)/i.test(lower)) {
      result.zone = 'daily';
      result.category = 'friends_hangout';
    } else if (/(xem phim|gym|thể thao|cầu lông|game|spa|massage|giải trí|vé số|ve so|hớt tóc|cắt tóc)/i.test(lower)) {
      result.zone = 'daily';
      result.category = 'daily_entertainment';
    } else if (/(khám bệnh|bác sĩ|thuốc|vitamin|tiêm ngừa|y tế)/i.test(lower)) {
      result.zone = 'daily';
      result.category = 'health_care';
    } else if (/(vé máy bay|vé tàu|thuê xe du lịch)/i.test(lower)) {
      result.zone = 'travel';
      result.category = 'travel_transport';
      if (!result.member_id) result.member_id = 'family';
    } else if (/(khách sạn|resort|homestay|villa|đặt phòng)/i.test(lower)) {
      result.zone = 'travel';
      result.category = 'travel_hotel';
      if (!result.member_id) result.member_id = 'family';
    } else if (/(du lịch|đi biển|tham quan|nghỉ dưỡng)/i.test(lower)) {
      result.zone = 'travel';
      result.category = 'travel_trip';
      if (!result.member_id) result.member_id = 'family';
    } else if (/(nhà hàng|khu vui chơi|cả nhà đi ăn|tiệc|ăn ngoài)/i.test(lower)) {
      result.zone = 'daily';
      result.category = 'travel_dining';
      if (!result.member_id) result.member_id = 'family';
    } else if (/(học phí|bán trú|tiếng anh|khóa học|chứng chỉ|sách|học đàn|học bơi|học vẽ|năng khiếu|học)/i.test(lower)) {
      result.zone = 'education';
      if (result.member_id === 'winie' || /(học phí|bán trú|tiếng anh|học đàn|học bơi|học vẽ|năng khiếu)/i.test(lower)) {
        result.member_id = 'winie';
        result.category = /(tiếng anh|học đàn|học bơi|học vẽ|năng khiếu|truyện)/i.test(lower)
          ? 'edu_winie_skills'
          : 'edu_winie';
      } else {
        result.category = /(sách|ebook|chứng chỉ|workshop)/i.test(lower)
          ? 'edu_parents_books'
          : 'edu_parents';
      }
    } else if (/(quà|biếu|thuốc bổ|phụ dưỡng|cho nội|cho ngoại|gửi nội|gửi ngoại|gửi ông bà|cho ông bà)/i.test(lower)) {
      result.zone = 'home';
      result.category = 'shop_gifts';
    } else if (/(sữa đặc|đu đủ|mít|bắp|xoài|chuối|dưa hấu|trái cây|rau củ)/i.test(lower)) {
      result.zone = 'home';
      result.category = 'food';
      if (!result.member_id) result.member_id = 'family';
    } else if (/(cafe|cà phê|ăn sáng|ăn trưa|ăn chiều|ăn tối|trà sữa|trà tắc|trà đào|nước cam|phở|bún|hủ tiếu|bánh mì|bánh canh|bánh bao|bò bía|cơm tấm|cơm sườn|xôi|cháo|ăn vặt)/i.test(lower)) {
      result.zone = 'daily';
      result.category = 'daily_meals';
    } else if (/(đi chợ|siêu thị|nấu cơm|thịt|cá|rau|trái cây)/i.test(lower)) {
      result.zone = 'home';
      result.category = 'food';
      if (!result.member_id) result.member_id = 'family';
    } else if (/(mỹ phẩm|skincare|son|nước hoa|làm tóc|nail|chăm sóc da)/i.test(lower)) {
      result.zone = 'shopping';
      result.category = 'shop_beauty';
    } else if (/(tai nghe|điện thoại|laptop|công nghệ|sạc|chuột|bàn phím|phụ kiện)/i.test(lower)) {
      result.zone = 'shopping';
      result.category = 'shop_tech';
    } else if (/(quần áo|giày|đồ chơi|lego|tã|bỉm|sữa|gia dụng|đồ lót|áo|quần|váy)/i.test(lower)) {
      result.zone = 'shopping';
      if (/(tã|bỉm|sữa|bình sữa)/i.test(lower)) {
        result.category = 'shop_winie';
        result.member_id = 'winie';
      } else if (result.member_id === 'winie' || /(đồ chơi|lego|búp bê)/i.test(lower)) {
        result.category = 'shop_winie_toys';
        result.member_id = 'winie';
      } else if (/(gia dụng|nước giặt|bếp)/i.test(lower)) {
        result.category = 'shop_home';
        if (!result.member_id) result.member_id = 'family';
      } else {
        result.category = 'shop_clothes';
      }
    }
  }

  // Clean note by stripping matched amount & trailing "thẻ" keyword
  const cleanedNote = trimmed
    .replace(matchedAmountStr, '')
    .replace(/\b(thẻ tín dụng|quẹt thẻ|thẻ)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  result.note = cleanedNote || trimmed;
  return result;
}

/**
 * Splits a multi-item Vietnamese text/voice transcript into individual entries.
 * Examples:
 * - "ăn sáng 45k, cafe 35k, mua sữa winie 650k" -> 3 entries
 * - "ăn sáng 45k với cafe 35k" -> 2 entries
 * - "ăn sáng và cafe 80k" -> 1 entry (only 1 amount -> kept together!)
 */
export function parseVietnameseMultiEntry(raw: string): ParsedQuickEntry[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Split on explicit delimiters OR Vietnamese conjunctions when followed by another phrase
  const rawSegments = trimmed
    .split(/(?:[,;\n]+|\s+(?:với|rồi|cộng thêm|thêm|và)\s+)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawSegments.length <= 1) {
    const single = parseVietnameseQuickEntry(trimmed);
    return single ? [single] : [];
  }

  // Only treat as multi-entry if at least 2 segments independently contain valid amounts.
  // Otherwise, e.g. "ăn sáng và cafe 80k", keep as 1 combined entry.
  const parsedSegments = rawSegments
    .map((seg) => parseVietnameseQuickEntry(seg))
    .filter((p): p is ParsedQuickEntry => Boolean(p && p.amount && p.amount > 0));

  if (parsedSegments.length >= 2) {
    return parsedSegments;
  }

  const single = parseVietnameseQuickEntry(trimmed);
  return single ? [single] : [];
}

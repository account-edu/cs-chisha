export type UserRole = 'student' | 'teacher';

export interface TasteProfile {
  spicyPreference: '不辣' | '微辣' | '中辣' | '特辣';
  favoriteFlavors: string[]; // e.g. ['咸鲜', '酸辣', '清淡', '酱香']
  dislikedIngredients: string[]; // e.g. ['香菜', '葱姜', '内脏', '花生过敏']
  budgetRange: [number, number]; // [min, max] RMB, e.g. [12, 25]
  dietaryGoal: '常规均衡' | '高蛋白减脂' | '养胃清淡' | '放纵碳水' | '经济实惠';
}

export interface User {
  id: string;
  name: string;
  avatar: string;
  role: UserRole;
  studentId?: string; // e.g. "202301****"
  department?: string; // e.g. "信息科学技术学院"
  university: string;
  campus: string;
  inviteCodeUsed: string;
  tasteProfile: TasteProfile | null;
  favorites: {
    stallIds: string[];
    dishIds: string[];
    reviewIds?: string[];
    canteenIds?: string[];
  };
}

export interface University {
  id: string;
  name: string;
  shortName: string;
  city: string;
  campuses: Campus[];
}

export interface Campus {
  id: string;
  name: string;
  isPilot: boolean; // Pilot mark
  canteenAreas: CanteenArea[];
}

export type AreaCategory = 'canteen' | 'campus_shop' | 'off_campus';

export interface CanteenArea {
  id: string;
  name: string; // e.g. "学一食堂", "家园食堂", "校内商业街", "畅春园美食街"
  category: AreaCategory;
  floorCount?: number;
  description: string;
  coverImage: string;
  stallCount: number;
}

export interface Dish {
  id: string;
  stallId: string;
  stallName: string;
  name: string;
  price: number;
  taste: string; // e.g. "微辣·鲜香"
  tasteTags: string[]; // ['微辣', '咸鲜', '下饭']
  ingredients: string[]; // ['鸡腿肉', '土豆', '青椒', '洋葱', '秘制酱汁']
  spicyLevel: 0 | 1 | 2 | 3; // 0=不辣, 1=微辣, 2=中辣, 3=重辣
  calories?: number;
  rating: number; // 4.8
  reviewCount: number;
  recommendationRate: number; // 96%
  imageUrl: string;
  isPopular?: boolean;
  isAuditApproved: boolean; // Admin approved or pending
  submittedBy?: string;
  mealTypes: ('breakfast' | 'lunch' | 'dinner' | 'snack')[];
}

export interface Stall {
  id: string;
  universityId: string;
  campusId: string;
  areaId: string; // references CanteenArea.id
  areaName: string; // "学一食堂"
  category: AreaCategory;
  name: string; // e.g. "江南风味窗 / 黄焖鸡米饭"
  windowNumber: string; // "2楼 08号档口"
  tags: string[]; // ['川湘菜', '炒菜盖饭', '经济实惠']
  averagePrice: number;
  rating: number;
  tasteScore: number;
  portionScore: number;
  valueScore: number;
  openHours: string;
  description: string;
  coverImage: string;
  shopPhotos: string[];
  menuPhotos: string[]; // 菜单大图
  dishes: Dish[];
  isPilotRecommended?: boolean;
}

export interface ReviewReply {
  id: string;
  reviewId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userRole: UserRole;
  content: string;
  createdAt: string;
  upvotes: number;
  isLiked?: boolean;
}

export interface Review {
  id: string;
  stallId: string;
  stallName: string;
  dishId?: string;
  dishName?: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userRole: UserRole;
  userDepartment?: string;
  rating: number; // 1-5
  tasteScore: number;
  portionScore: number;
  valueScore: number;
  content: string;
  photos: string[]; // 免审核展示晒图
  createdAt: string;
  upvotes: number;
  downvotes: number;
  replies: ReviewReply[];
  isUserUpvoted?: boolean;
  isUserDownvoted?: boolean;
  isFavorited?: boolean;
  isReported?: boolean;
  status: 'active' | 'deleted';
}

export interface DiningRecord {
  id: string;
  date: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  stallName: string;
  dishName: string;
  price: number;
  rating?: number;
  comment?: string;
}

export interface InviteCode {
  id: string;
  code: string; // e.g. "PKU26-XY1-89B2"
  university: string;
  campus: string;
  canteen: string;
  issuedTo?: string; // Name or student contact in offline beta
  issuedDate: string;
  isUsed: boolean;
  usedBy?: string;
  status: 'active' | 'used' | 'revoked';
}

export interface DishSubmission {
  id: string;
  stallId: string;
  stallName: string;
  dishName: string;
  price: number;
  taste: string;
  ingredients: string[];
  imageUrl: string;
  submittedBy: string;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  auditNotes?: string;
}

export interface ReportItem {
  id: string;
  reviewId: string;
  reporterId: string;
  reporterName: string;
  targetContent: string;
  stallName: string;
  reason: '恶意刷差评' | '广告引流' | '人身攻击' | '虚假菜品信息' | '其他';
  description?: string;
  reportedAt: string;
  status: 'pending' | 'approved_delete' | 'rejected';
}

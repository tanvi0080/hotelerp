import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface MenuDishInput {
  name: string;
  price: number;
  plateType?: string;
  imageUrl?: string;
  description?: string;
}

interface SubcategoryGroup {
  category: string;
  subcategory: string | null;
  defaultImage: string;
  defaultPlateType?: string;
  items: MenuDishInput[];
}

const CATEGORIES = [
  {
    name: 'Gujarati',
    description: 'Traditional Gujarati Subji & Rotli / Rotlo',
    hasSubcategories: true,
    sortOrder: 1,
    subcategories: ['Subji', 'Rotli / Rotlo'],
  },
  {
    name: 'Punjabi',
    description: 'Punjabi Starter, Soup, Veg, Paneer, Kofta, Kaju, Dal, Rice & Tandoori',
    hasSubcategories: true,
    sortOrder: 2,
    subcategories: [
      'Starter',
      'Soup',
      'Veg',
      'Paneer',
      'Special Paneer',
      'Kofta',
      'Kaju',
      'Dal',
      'Rice',
      'Tandoori',
    ],
  },
  {
    name: 'South Indian',
    description: 'Dosa, Mysore Dosa, Fancy Dosa, Fry Dosa, Paper Dosa & Uttapam',
    hasSubcategories: true,
    sortOrder: 3,
    subcategories: ['Dosa', 'Mysore Dosa', 'Fancy Dosa', 'Fry Dosa', 'Paper Dosa', 'Uttapam'],
  },
  {
    name: 'Chinese',
    description: 'Direct Chinese dishes (no subcategories)',
    hasSubcategories: false,
    sortOrder: 4,
    subcategories: [],
  },
  {
    name: 'Salad',
    description: 'Fresh Green & Tomato Salads',
    hasSubcategories: false,
    sortOrder: 5,
    subcategories: [],
  },
  {
    name: 'Soft Drink',
    description: 'Buttermilk, Lassi, Curd & Cold Drinks',
    hasSubcategories: false,
    sortOrder: 6,
    subcategories: [],
  },
];

const RASTHAL_MENU: SubcategoryGroup[] = [
  {
    category: 'Gujarati',
    subcategory: 'Subji',
    defaultImage: '/menu-img/gujratidish.png',
    defaultPlateType: 'Full Plate',
    items: [
      {
        name: 'Lunch Full Plate',
        price: 140,
        plateType: 'Full Plate',
        imageUrl: '/menu-img/gujratidish.png',
        description:
          'Churma na Laddu, Bharela Ringna, Kathol Subji, Vegetable Subji, Rotli, Bhakhri, Dal-Bhat, Chas, Papad, Salad',
      },
      {
        name: 'Dinner Full Plate',
        price: 150,
        plateType: 'Full Plate',
        imageUrl: '/menu-img/gujratidish.png',
        description:
          'Matla Undhiyu, Rajwadi Thokli, Sev Tamota / Ringna Bharthu, Rotli, Bhakri, Bajra Rotlo, Kathi-Khichdi, Dahi, Chas, Papad, Salad',
      },
      { name: 'Gujarati Full Plate', price: 200, imageUrl: '/menu-img/gujratidish.png' },
      { name: 'Matla Undhiyu', price: 70, imageUrl: '/menu-img/undhiyu.jpg' },
      { name: 'Rajvadi Undhiyu', price: 60, imageUrl: '/menu-img/undhiyu.jpg' },
      { name: 'Sev Tameta', price: 60, imageUrl: '/menu-img/gujratidish.png' },
      { name: 'Bengan Bhartha / Brinjal Bhartha', price: 60, imageUrl: '/menu-img/gujratidish.png' },
      { name: 'Stuffed Brinjal', price: 60, imageUrl: '/menu-img/gujratidish.png' },
      { name: 'Mix Green Vegetable', price: 60, imageUrl: '/menu-img/veg.jpg' },
      { name: 'Kaju Gathiya', price: 80, imageUrl: '/menu-img/kajugathiya.png' },
      { name: 'Thokali', price: 60, imageUrl: '/menu-img/gujratidish.png' },
      { name: 'Stir Fried Curd', price: 70, imageUrl: '/menu-img/gujratidish.png' },
      { name: 'Stir Fried Rotlo (Vagharelo Rotlo)', price: 110, imageUrl: '/menu-img/rotlo.png' },
      { name: 'Gujarati Dal-Rice', price: 60, imageUrl: '/menu-img/dal.webp' },
      { name: 'Kathi-Khichadi', price: 60, imageUrl: '/menu-img/rise.jpg' },
      { name: 'Churma Laddu', price: 15, plateType: 'Piece', imageUrl: '/menu-img/gujratidish.png' },
    ],
  },
  {
    category: 'Gujarati',
    subcategory: 'Rotli / Rotlo',
    defaultImage: '/menu-img/rotli.jpg',
    defaultPlateType: 'Piece',
    items: [
      { name: 'Plain Roti', price: 10, imageUrl: '/menu-img/rotli.jpg' },
      { name: 'Roti with Ghee', price: 15, imageUrl: '/menu-img/rotli.jpg' },
      { name: 'Bajra Rotlo', price: 30, imageUrl: '/menu-img/rotlo.png' },
      { name: 'Juwar Rotlo', price: 30, imageUrl: '/menu-img/rotlo.png' },
      { name: 'Bhakhari', price: 20, imageUrl: '/menu-img/rotlo.png' },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Starter',
    defaultImage: '/menu-img/papad.png',
    defaultPlateType: 'Plate',
    items: [
      { name: 'Finger Chips', price: 80, imageUrl: '/menu-img/started.jpg' },
      { name: 'Masala Papad', price: 30, imageUrl: '/menu-img/papad.png' },
      { name: 'Sev Masala Papad', price: 40, imageUrl: '/menu-img/papad.png' },
      { name: 'Fry Papad', price: 25, imageUrl: '/menu-img/papad.png' },
      { name: 'Roasted Papad', price: 20, imageUrl: '/menu-img/papad.png' },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Soup',
    defaultImage: '/menu-img/soup.png',
    defaultPlateType: 'Bowl',
    items: [
      { name: 'Tomato Soup', price: 100, imageUrl: '/menu-img/soup.png' },
      { name: 'Manchow Soup', price: 100, imageUrl: '/menu-img/soup.webp' },
      { name: 'Hot & Sour Soup', price: 100, imageUrl: '/menu-img/soup.webp' },
      { name: 'Veg. Clear Soup', price: 100, imageUrl: '/menu-img/soup.png' },
      { name: 'Veg. Sweet Corn Soup', price: 100, imageUrl: '/menu-img/soup.png' },
      { name: 'Sweet Corn Soup', price: 110, imageUrl: '/menu-img/soup.png' },
      { name: 'Mushroom Soup', price: 110, imageUrl: '/menu-img/soup.webp' },
      { name: 'Noodles Soup', price: 110, imageUrl: '/menu-img/soup.webp' },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Veg',
    defaultImage: '/menu-img/kaju22.png',
    defaultPlateType: 'Full Plate',
    items: [
      { name: 'Veg. Hariyali', price: 160, imageUrl: '/menu-img/veg.jpg' },
      { name: 'Veg. Kolhapuri', price: 170 },
      { name: 'Veg. Kadai', price: 170 },
      { name: 'Veg. Handi', price: 170 },
      { name: 'Veg. Makhanwala', price: 170 },
      { name: 'Veg. Tufani (Spicy)', price: 170 },
      { name: 'Veg. Jaipuri', price: 170 },
      { name: 'Veg. Dilruba', price: 170 },
      { name: 'Veg. Rajwadi', price: 170 },
      { name: 'Veg. Singapuri', price: 170 },
      { name: 'Veg. Tawa Masala', price: 170 },
      { name: 'Veg. Chatpata', price: 170 },
      { name: 'Veg. Shahi Kurma (Sweet)', price: 170 },
      { name: 'Veg. Balti', price: 170 },
      { name: 'Veg. Mushroom', price: 170 },
      { name: 'Veg. Mix', price: 170, imageUrl: '/menu-img/veg.jpg' },
      { name: 'Veg. Maharaja', price: 180 },
      { name: 'Veg. Maharaja Handi', price: 180 },
      { name: 'Veg. Tawa Angara', price: 190 },
      { name: 'Veg. Sp. Rasthal', price: 200, imageUrl: '/menu-img/punjabi1.jpg' },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Paneer',
    defaultImage: '/menu-img/paneer2.png',
    defaultPlateType: 'Full Plate',
    items: [
      { name: 'Paneer Tikka Masala', price: 180, imageUrl: '/menu-img/paneer.jpg' },
      { name: 'Paneer Palak', price: 180 },
      { name: 'Paneer Butter Masala', price: 190 },
      { name: 'Paneer Tufani', price: 190 },
      { name: 'Paneer Hungama', price: 190 },
      { name: 'Paneer Chatpata', price: 190 },
      { name: 'Paneer Kadai', price: 190 },
      { name: 'Paneer Handi', price: 190 },
      { name: 'Paneer Tawa', price: 190 },
      { name: 'Paneer Balti', price: 190 },
      { name: 'Paneer Taka Tak', price: 190 },
      { name: 'Paneer Bhurji', price: 200, imageUrl: '/menu-img/paneer.jpg' },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Special Paneer',
    defaultImage: '/menu-img/sppaneer.jpeg',
    defaultPlateType: 'Full Plate',
    items: [
      { name: 'Paneer Lajawab', price: 190 },
      { name: 'Paneer Jwalamukhi', price: 190 },
      { name: 'Paneer Silsila', price: 190 },
      { name: 'Paneer Diwani Handi', price: 190 },
      { name: 'Paneer Maharani Handi', price: 190 },
      { name: 'Paneer Began Bar', price: 200 },
      { name: 'Paneer Rajwadi', price: 200 },
      { name: 'Paneer Darbari', price: 200 },
      { name: 'Paneer Maharaja', price: 200 },
      { name: 'Paneer Singapuri', price: 200 },
      { name: 'Paneer Hyderabadi', price: 200 },
      { name: 'Paneer Cheese Butter Masala', price: 210 },
      { name: 'Paneer Angara', price: 210 },
      { name: 'Paneer Patiala', price: 220 },
      { name: 'Paneer Kaju Masala', price: 230, imageUrl: '/menu-img/paneer2.png' },
      { name: 'Paneer Sp. Paneer', price: 240 },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Kofta',
    defaultImage: '/menu-img/kofta2.jpg',
    defaultPlateType: 'Full Plate',
    items: [
      { name: 'Veg. Kofta', price: 170, imageUrl: '/menu-img/kofta.jpg' },
      { name: 'Cheese Kofta', price: 180 },
      { name: 'Paneer Kofta', price: 190 },
      { name: 'Malai Kofta (Sweet)', price: 190 },
      { name: 'Paneer Shahi Kurma', price: 200 },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Kaju',
    defaultImage: '/menu-img/kaju2.png',
    defaultPlateType: 'Full Plate',
    items: [
      { name: 'Kaju Masala', price: 220, imageUrl: '/menu-img/kaju.jpg' },
      { name: 'Khoya Kaju (Sweet)', price: 220 },
      { name: 'Kaju Curry', price: 220, imageUrl: '/menu-img/kaju2.png' },
      { name: 'Kaju Kadai', price: 230 },
      { name: 'Kaju Butter Masala', price: 230 },
      { name: 'Kaju Tawa Masala', price: 230 },
      { name: 'Kaju Mushroom Masala', price: 230 },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Dal',
    defaultImage: '/menu-img/dal.webp',
    defaultPlateType: 'Full Plate',
    items: [
      { name: 'Dal Fry', price: 100 },
      { name: 'Dal Fry Butter', price: 110 },
      { name: 'Dal Tadka', price: 120 },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Rice',
    defaultImage: '/menu-img/rise.jpg',
    defaultPlateType: 'Full Plate',
    items: [
      { name: 'Plain Rice', price: 80 },
      { name: 'Steam Rice', price: 90 },
      { name: 'Jeera Rice', price: 100 },
      { name: 'Masala Rice', price: 110 },
      { name: 'Veg. Pulav', price: 120 },
      { name: 'Veg. Biryani', price: 120 },
      { name: 'Veg. Hyderabadi Biryani', price: 130 },
      { name: 'Peas Pulav', price: 100 },
      { name: 'Kashmiri Pulav (Sweet)', price: 140 },
      { name: 'Kaju Pulav', price: 140 },
      { name: 'Sp. Rasthal Pulav', price: 160 },
      { name: 'Sp. Rasthal Biryani', price: 170 },
    ],
  },
  {
    category: 'Punjabi',
    subcategory: 'Tandoori',
    defaultImage: '/menu-img/tandoori.jpg',
    defaultPlateType: 'Piece',
    items: [
      { name: 'Plain Chapati', price: 10 },
      { name: 'Butter Chapati', price: 15 },
      { name: 'Plain Roti', price: 25 },
      { name: 'Butter Roti', price: 30 },
      { name: 'Plain Naan', price: 35 },
      { name: 'Butter Naan', price: 40 },
      { name: 'Plain Kulcha', price: 40 },
      { name: 'Butter Kulcha', price: 50 },
      { name: 'Plain Paratha', price: 40 },
      { name: 'Butter Paratha', price: 45 },
      { name: 'Cheese Naan', price: 60 },
      { name: 'Garlic Naan', price: 70 },
      { name: 'Aloo Paratha', price: 60 },
    ],
  },
  {
    category: 'South Indian',
    subcategory: 'Dosa',
    defaultImage: '/menu-img/dosa2.png',
    defaultPlateType: 'Plate',
    items: [
      { name: 'Masala Dosa', price: 110, imageUrl: '/menu-img/dhosa.webp' },
      { name: 'Garlic Masala Dosa', price: 110 },
      { name: 'Aloo Palak Masala Dosa', price: 110 },
      { name: 'Cheese Masala Dosa', price: 120 },
      { name: 'Garlic Cheese Masala Dosa', price: 120 },
      { name: 'Paneer Masala Dosa', price: 140 },
      { name: 'Cheese Paneer Masala Dosa', price: 150 },
      { name: 'Sp. Rasthal Masala Dosa', price: 150, imageUrl: '/menu-img/south1.jpg' },
    ],
  },
  {
    category: 'South Indian',
    subcategory: 'Mysore Dosa',
    defaultImage: '/menu-img/mysore2.png',
    defaultPlateType: 'Plate',
    items: [
      { name: 'Mysore Masala Dosa', price: 110, imageUrl: '/menu-img/mysordhosa.jpg' },
      { name: 'Cheese Mysore Masala Dosa', price: 120 },
      { name: 'Schezwan Mysore Masala Dosa', price: 120 },
      { name: 'Mysore Masala Bhaji', price: 130 },
      { name: 'Cheese Masala Bhaji', price: 140 },
      { name: 'Cheese Paneer Bhaji', price: 150 },
      { name: 'Paneer Tikka Mysore Masala Dosa', price: 160 },
      { name: 'Sp. Rasthal Masala Bhaji', price: 200 },
    ],
  },
  {
    category: 'South Indian',
    subcategory: 'Fancy Dosa',
    defaultImage: '/menu-img/fancy.JPG',
    defaultPlateType: 'Plate',
    items: [
      { name: 'Palak Roll', price: 140, imageUrl: '/menu-img/fancydhosa.webp' },
      { name: 'Sweet Corn Dosa', price: 140 },
      { name: 'Sandwich Dosa', price: 140 },
      { name: 'Maggie Dosa', price: 140 },
      { name: 'Singapuri Dosa', price: 150 },
      { name: 'Jini Roll', price: 160, imageUrl: '/menu-img/fancydhosa1.png' },
      { name: 'Spring Roll Dosa', price: 160 },
      { name: 'Pizza Dosa', price: 160 },
      { name: 'Cheese Maggie Dosa', price: 160 },
      { name: 'American Noodles Dosa', price: 160 },
      { name: 'Dilkhush Dosa', price: 160 },
      { name: 'Gotalo', price: 170 },
      { name: 'Italian Dosa', price: 170 },
      { name: 'Paneer Chilli Dosa', price: 170 },
      { name: 'Dabeli Dosa', price: 170 },
      { name: 'Raja Rani Dosa', price: 180 },
      { name: 'Green Gotalo', price: 180 },
      { name: 'Mix Fancy Dosa', price: 190 },
      { name: 'Sp. Rasthal Dosa', price: 200 },
      { name: 'Bahubali Dosa', price: 220, imageUrl: '/menu-img/fancydosa.jpg' },
    ],
  },
  {
    category: 'South Indian',
    subcategory: 'Fry Dosa',
    defaultImage: '/menu-img/frydosa.jpeg',
    defaultPlateType: 'Plate',
    items: [
      { name: 'Masala Fry Dosa', price: 150 },
      { name: 'Mysore Fry Dosa', price: 170 },
      { name: 'Mix Fry Dosa', price: 190 },
      { name: 'Paneer Cheese Mix Fry Dosa', price: 200 },
      { name: 'Sp. Rasthal Fry Dosa', price: 220 },
    ],
  },
  {
    category: 'South Indian',
    subcategory: 'Paper Dosa',
    defaultImage: '/menu-img/paperdosa.jpg',
    defaultPlateType: 'Plate',
    items: [
      { name: 'Butter Paper', price: 40 },
      { name: 'Paper Dosa', price: 50 },
      { name: 'Garlic Paper', price: 60 },
      { name: 'Cheese Paper', price: 70 },
      { name: 'Nylon Paper', price: 70 },
      { name: 'Cheese Garlic Paper', price: 80 },
      { name: 'Cheese Nylon Paper', price: 90 },
      { name: 'Cheese Paneer Paper', price: 100 },
    ],
  },
  {
    category: 'South Indian',
    subcategory: 'Uttapam',
    defaultImage: '/menu-img/uttapam2.png',
    defaultPlateType: 'Plate',
    items: [
      { name: 'Sada Uttapam', price: 120, imageUrl: '/menu-img/uttapam.jpg' },
      { name: 'Onion Uttapam', price: 130 },
      { name: 'Tomato Uttapam', price: 130 },
      { name: 'Masala Uttapam', price: 140 },
      { name: 'Mysore Uttapam', price: 150 },
      { name: 'Cheese Masala Uttapam', price: 150 },
      { name: 'Cheese Maggie Uttapam', price: 160 },
      { name: 'Sp. Uttapam', price: 170 },
      { name: 'Pizza Uttapam', price: 190 },
      { name: 'Sp. Rasthal Uttapam', price: 200 },
    ],
  },
  {
    category: 'Chinese',
    subcategory: null,
    defaultImage: '/menu-img/chinese.jpg',
    defaultPlateType: 'Full Plate',
    items: [
      { name: 'Manchurian Dry', price: 130, imageUrl: '/menu-img/manchuriyan.jpg' },
      { name: 'Manchurian Gravy', price: 120, imageUrl: '/menu-img/manchuriyan.jpg' },
      { name: 'Paneer Chilli Dry', price: 170, imageUrl: '/menu-img/chinese1.png' },
      { name: 'Paneer Chilli Gravy', price: 160, imageUrl: '/menu-img/chinese1.png' },
      { name: 'Chinese Bhel', price: 130 },
      { name: 'Bombay Bhel', price: 140 },
      { name: 'Veg. Hakka Noodles', price: 120 },
      { name: 'Dragon Potato', price: 160 },
      { name: 'Manchurian Noodles', price: 130 },
      { name: 'Veg. Fried Rice', price: 110 },
      { name: 'Singapuri Fried Rice', price: 120 },
      { name: 'Schezwan Fried Rice', price: 120 },
      { name: 'Mushroom Fried Rice', price: 120 },
    ],
  },
  {
    category: 'Salad',
    subcategory: null,
    defaultImage: '/menu-img/salad.jpg',
    defaultPlateType: 'Plate',
    items: [
      { name: 'Green Salad', price: 50 },
      { name: 'Tomato Salad', price: 40 },
    ],
  },
  {
    category: 'Soft Drink',
    subcategory: null,
    defaultImage: '/menu-img/softdrink.jpg',
    defaultPlateType: 'Glass / Bottle',
    items: [
      { name: 'Butter Milk', price: 20 },
      { name: 'Masala Butter Milk', price: 30 },
      { name: 'Sweet Lassi', price: 60 },
      { name: 'Curd', price: 20 },
      { name: 'Thums Up', price: 20 },
      { name: 'Mazza', price: 20 },
      { name: 'Sprite', price: 20 },
      { name: 'Mineral Water', price: 20 },
    ],
  },
];

async function importMenu() {
  console.log('Importing Hotel Rasthal full menu into PostgreSQL...');

  const categoryMap = new Map<string, number>();
  const subcategoryMap = new Map<string, number>();

  for (const cat of CATEGORIES) {
    const c = await prisma.foodCategory.upsert({
      where: { name: cat.name },
      update: {
        description: cat.description,
        hasSubcategories: cat.hasSubcategories,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: {
        name: cat.name,
        description: cat.description,
        hasSubcategories: cat.hasSubcategories,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
    categoryMap.set(cat.name, c.id);

    for (let i = 0; i < cat.subcategories.length; i++) {
      const subName = cat.subcategories[i];
      const sub = await prisma.foodSubcategory.upsert({
        where: { categoryId_name: { categoryId: c.id, name: subName } },
        update: { sortOrder: i + 1, isActive: true },
        create: { categoryId: c.id, name: subName, sortOrder: i + 1, isActive: true },
      });
      subcategoryMap.set(`${cat.name}:${subName}`, sub.id);
    }
  }

  let createdCount = 0;
  let updatedCount = 0;

  for (const group of RASTHAL_MENU) {
    const categoryId = categoryMap.get(group.category);
    if (!categoryId) continue;
    const subcategoryId = group.subcategory
      ? subcategoryMap.get(`${group.category}:${group.subcategory}`) ?? null
      : null;

    for (const item of group.items) {
      const imageUrl = item.imageUrl ?? group.defaultImage;
      const plateType = item.plateType ?? group.defaultPlateType ?? 'Full Plate';

      const existing = await prisma.foodItem.findFirst({
        where: { categoryId, subcategoryId, name: item.name },
      });

      if (existing) {
        await prisma.foodItem.update({
          where: { id: existing.id },
          data: {
            price: item.price,
            plateType,
            imageUrl,
            description: item.description ?? existing.description,
            isAvailable: true,
          },
        });
        updatedCount++;
      } else {
        await prisma.foodItem.create({
          data: {
            categoryId,
            subcategoryId,
            name: item.name,
            price: item.price,
            plateType,
            imageUrl,
            description: item.description ?? null,
            isAvailable: true,
          },
        });
        createdCount++;
      }
    }
  }

  console.log(`Rasthal Menu Import complete: ${createdCount} created, ${updatedCount} updated.`);
}

importMenu()
  .catch((err) => {
    console.error('Import failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

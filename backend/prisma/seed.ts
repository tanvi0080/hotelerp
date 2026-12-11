import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'DASHBOARD_VIEW', name: 'View Dashboard', module: 'Dashboard' },
  { code: 'MENU_MANAGE', name: 'Manage Food Menu & Categories', module: 'Food Menu' },
  { code: 'BOOKING_VIEW', name: 'View Advance Bookings', module: 'Advance Booking' },
  { code: 'BOOKING_CREATE', name: 'Create Advance Bookings', module: 'Advance Booking' },
  { code: 'BOOKING_EDIT', name: 'Edit & Pay Advance Bookings', module: 'Advance Booking' },
  { code: 'PRODUCTION_VIEW', name: 'View Production Invoices', module: 'Production Invoice' },
  { code: 'PRODUCTION_CREATE', name: 'Create & Edit Production Invoices', module: 'Production Invoice' },
  { code: 'FINAL_INVOICE_VIEW', name: 'View Final Invoices', module: 'Final Invoice' },
  { code: 'FINAL_INVOICE_CONVERT', name: 'Convert Booking to Final Invoice', module: 'Final Invoice' },
  { code: 'INVOICE_CANCEL', name: 'Cancel Invoices & Bookings', module: 'Invoices' },
  { code: 'CUSTOMER_MANAGE', name: 'Manage Customers', module: 'Customers' },
  { code: 'EXPENSE_MANAGE', name: 'Manage Expenses', module: 'Expenses' },
  { code: 'REPORTS_VIEW', name: 'View Sales & Analytics Reports', module: 'Reports' },
  { code: 'ALERTS_VIEW', name: 'View Alerts & Notifications', module: 'Alerts' },
  { code: 'ADMIN_MANAGE', name: 'Manage Admin Users & Permissions', module: 'Admin' },
];

const EXPENSE_CATEGORIES = [
  { name: 'Electricity Bill', slug: 'electricity-bill', sortOrder: 1 },
  { name: 'Water Bill', slug: 'water-bill', sortOrder: 2 },
  { name: 'Gas Bill', slug: 'gas-bill', sortOrder: 3 },
  { name: 'Restaurant Rent', slug: 'restaurant-rent', sortOrder: 4 },
  { name: 'Employee Salary', slug: 'employee-salary', sortOrder: 5 },
  { name: 'Raw Material Purchase', slug: 'raw-material-purchase', sortOrder: 6 },
  { name: 'Vegetables', slug: 'vegetables', sortOrder: 7 },
  { name: 'Flour', slug: 'flour', sortOrder: 8 },
  { name: 'Oil and Ghee', slug: 'oil-and-ghee', sortOrder: 9 },
  { name: 'Maintenance', slug: 'maintenance', sortOrder: 10 },
  { name: 'Cleaning', slug: 'cleaning', sortOrder: 11 },
  { name: 'Transportation', slug: 'transportation', sortOrder: 12 },
  { name: 'Internet', slug: 'internet', sortOrder: 13 },
  { name: 'Packaging', slug: 'packaging', sortOrder: 14 },
  { name: 'Other Charges', slug: 'other-charges', sortOrder: 15 },
];

async function main() {
  console.log('Seeding HotelERP database...');

  // 1. Permissions
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, module: perm.module },
      create: perm,
    });
  }
  const allPerms = await prisma.permission.findMany();
  const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

  // 2. Roles
  const superAdminRole = await prisma.role.upsert({
    where: { name: 'SUPER_ADMIN' },
    update: { description: 'Full access to all restaurant ERP modules and admin controls' },
    create: {
      name: 'SUPER_ADMIN',
      description: 'Full access to all restaurant ERP modules and admin controls',
    },
  });

  const managerRole = await prisma.role.upsert({
    where: { name: 'MANAGER' },
    update: { description: 'Operations manager for menu, bookings, invoices, expenses, and reports' },
    create: {
      name: 'MANAGER',
      description: 'Operations manager for menu, bookings, invoices, expenses, and reports',
    },
  });

  const billingRole = await prisma.role.upsert({
    where: { name: 'BILLING_ADMIN' },
    update: { description: 'Counter billing, advance bookings, and production invoices' },
    create: {
      name: 'BILLING_ADMIN',
      description: 'Counter billing, advance bookings, and production invoices',
    },
  });

  // Assign permissions to roles
  for (const perm of allPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: superAdminRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: superAdminRole.id, permissionId: perm.id },
    });
  }

  const managerCodes = PERMISSIONS.filter((p) => p.code !== 'ADMIN_MANAGE').map((p) => p.code);
  for (const code of managerCodes) {
    const pid = permByCode.get(code);
    if (pid) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: managerRole.id, permissionId: pid } },
        update: {},
        create: { roleId: managerRole.id, permissionId: pid },
      });
    }
  }

  const billingCodes = [
    'DASHBOARD_VIEW',
    'BOOKING_VIEW',
    'BOOKING_CREATE',
    'BOOKING_EDIT',
    'PRODUCTION_VIEW',
    'PRODUCTION_CREATE',
    'FINAL_INVOICE_VIEW',
    'FINAL_INVOICE_CONVERT',
    'CUSTOMER_MANAGE',
    'ALERTS_VIEW',
  ];
  for (const code of billingCodes) {
    const pid = permByCode.get(code);
    if (pid) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: billingRole.id, permissionId: pid } },
        update: {},
        create: { roleId: billingRole.id, permissionId: pid },
      });
    }
  }

  // 3. Initial Admin Users
  const superPass = await bcrypt.hash('SuperAdmin@123', 10);
  await prisma.user.upsert({
    where: { username: 'superadmin' },
    update: {},
    create: {
      name: 'Super Admin',
      username: 'superadmin',
      email: 'superadmin@hotelerp.local',
      mobile: '9999999999',
      passwordHash: superPass,
      roleId: superAdminRole.id,
      isActive: true,
    },
  });

  const adminDefaultPass = await bcrypt.hash('hotel@123', 10);
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      name: 'Admin',
      username: 'admin',
      email: 'admin@hotelerp.local',
      mobile: '9876543210',
      passwordHash: adminDefaultPass,
      roleId: superAdminRole.id,
      isActive: true,
    },
  });

  const adminUsers = [
    {
      name: 'Admin One',
      username: 'admin1',
      email: 'admin1@hotelerp.local',
      mobile: '9876500001',
      password: 'SecurePassword1',
      roleId: managerRole.id,
    },
    {
      name: 'Admin Two',
      username: 'admin2',
      email: 'admin2@hotelerp.local',
      mobile: '9876500002',
      password: 'SecurePassword2',
      roleId: billingRole.id,
    },
    {
      name: 'Admin Three',
      username: 'admin3',
      email: 'admin3@hotelerp.local',
      mobile: '9876500003',
      password: 'SecurePassword3',
      roleId: billingRole.id,
    },
  ];

  for (const u of adminUsers) {
    const hash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: {
        name: u.name,
        username: u.username,
        email: u.email,
        mobile: u.mobile,
        passwordHash: hash,
        roleId: u.roleId,
        isActive: true,
      },
    });
  }

  // 4. Food Categories, Subcategories & Sample Items
  const menuTree = [
    {
      name: 'Gujarati',
      description: 'Traditional Gujarati Thali, Subji, and Rotli / Rotlo',
      hasSubcategories: true,
      sortOrder: 1,
      subcategories: ['Subji', 'Rotli / Rotlo'],
    },
    {
      name: 'Punjabi',
      description: 'Rich North Indian & Punjabi Curries, Tandoori, and Starters',
      hasSubcategories: true,
      sortOrder: 2,
      subcategories: [
        'Soup',
        'Veg',
        'Paneer',
        'Special Paneer',
        'Kofta',
        'Kaju',
        'Dal',
        'Rice',
        'Tandoori',
        'Starter',
      ],
    },
    {
      name: 'South Indian',
      description: 'Crispy Dosas and Uttapam',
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
  ];

  const categoryMap = new Map<string, number>();
  const subcategoryMap = new Map<string, number>();

  for (const cat of menuTree) {
    const createdCat = await prisma.foodCategory.upsert({
      where: { name: cat.name },
      update: {
        description: cat.description,
        hasSubcategories: cat.hasSubcategories,
        sortOrder: cat.sortOrder,
      },
      create: {
        name: cat.name,
        description: cat.description,
        hasSubcategories: cat.hasSubcategories,
        sortOrder: cat.sortOrder,
      },
    });
    categoryMap.set(cat.name, createdCat.id);

    for (let i = 0; i < cat.subcategories.length; i++) {
      const subName = cat.subcategories[i];
      const createdSub = await prisma.foodSubcategory.upsert({
        where: { categoryId_name: { categoryId: createdCat.id, name: subName } },
        update: { sortOrder: i + 1 },
        create: {
          categoryId: createdCat.id,
          name: subName,
          sortOrder: i + 1,
        },
      });
      subcategoryMap.set(`${cat.name}:${subName}`, createdSub.id);
    }
  }

  // Seed starter food items only if food_items is empty
  const existingItemCount = await prisma.foodItem.count();
  if (existingItemCount === 0) {
    const starterItems = [
      {
        category: 'Gujarati',
        subcategory: 'Subji',
        name: 'Gujarati Full Plate',
        gujaratiName: 'ગુજરાતી ફુલ થાળી',
        price: 200,
        plateType: 'Full Plate',
        description: 'Complete Gujarati thali with 2 subji, dal, bhat, rotli, farsan & chaas',
      },
      {
        category: 'Gujarati',
        subcategory: 'Subji',
        name: 'Sev Tameta Subji',
        gujaratiName: 'સેવ ટામેટા શાક',
        price: 110,
        plateType: 'Full Plate',
      },
      {
        category: 'Gujarati',
        subcategory: 'Subji',
        name: 'Kathiyawadi Undhiyu',
        gujaratiName: 'કાઠિયાવાડી ઊંધિયું',
        price: 160,
        plateType: 'Full Plate',
      },
      {
        category: 'Gujarati',
        subcategory: 'Rotli / Rotlo',
        name: 'Extra Rotli',
        gujaratiName: 'રોટલી',
        price: 10,
        plateType: 'Piece',
      },
      {
        category: 'Gujarati',
        subcategory: 'Rotli / Rotlo',
        name: 'Bajra Rotlo with Ghee',
        gujaratiName: 'બાજરાનો રોટલો',
        price: 35,
        plateType: 'Piece',
      },
      {
        category: 'Punjabi',
        subcategory: 'Soup',
        name: 'Tomato Cream Soup',
        price: 90,
        plateType: 'Bowl',
      },
      {
        category: 'Punjabi',
        subcategory: 'Starter',
        name: 'Paneer Tikka Dry',
        price: 220,
        plateType: 'Full Plate',
      },
      {
        category: 'Punjabi',
        subcategory: 'Paneer',
        name: 'Paneer Butter Masala',
        price: 230,
        plateType: 'Full Plate',
      },
      {
        category: 'Punjabi',
        subcategory: 'Special Paneer',
        name: 'Paneer Angara Special',
        price: 270,
        plateType: 'Full Plate',
      },
      {
        category: 'Punjabi',
        subcategory: 'Kaju',
        name: 'Kaju Curry',
        price: 260,
        plateType: 'Full Plate',
      },
      {
        category: 'Punjabi',
        subcategory: 'Kofta',
        name: 'Malai Kofta',
        price: 240,
        plateType: 'Full Plate',
      },
      {
        category: 'Punjabi',
        subcategory: 'Veg',
        name: 'Veg Kolhapuri',
        price: 190,
        plateType: 'Full Plate',
      },
      {
        category: 'Punjabi',
        subcategory: 'Dal',
        name: 'Dal Tadka',
        price: 150,
        plateType: 'Full Plate',
      },
      {
        category: 'Punjabi',
        subcategory: 'Rice',
        name: 'Jeera Rice',
        price: 140,
        plateType: 'Full Plate',
      },
      {
        category: 'Punjabi',
        subcategory: 'Tandoori',
        name: 'Butter Naan',
        price: 45,
        plateType: 'Piece',
      },
      {
        category: 'South Indian',
        subcategory: 'Dosa',
        name: 'Masala Dosa',
        price: 120,
        plateType: 'Plate',
      },
      {
        category: 'South Indian',
        subcategory: 'Mysore Dosa',
        name: 'Mysore Masala Dosa',
        price: 150,
        plateType: 'Plate',
      },
      {
        category: 'South Indian',
        subcategory: 'Fancy Dosa',
        name: 'Cheese Chilli Fancy Dosa',
        price: 180,
        plateType: 'Plate',
      },
      {
        category: 'South Indian',
        subcategory: 'Fry Dosa',
        name: 'Jini Fry Dosa',
        price: 190,
        plateType: 'Plate',
      },
      {
        category: 'South Indian',
        subcategory: 'Paper Dosa',
        name: 'Butter Paper Dosa',
        price: 130,
        plateType: 'Plate',
      },
      {
        category: 'South Indian',
        subcategory: 'Uttapam',
        name: 'Onion Tomato Uttapam',
        price: 130,
        plateType: 'Plate',
      },
      {
        category: 'Chinese',
        subcategory: null,
        name: 'Veg Manchurian Dry',
        price: 160,
        plateType: 'Full Plate',
      },
      {
        category: 'Chinese',
        subcategory: null,
        name: 'Veg Hakka Noodles',
        price: 150,
        plateType: 'Full Plate',
      },
      {
        category: 'Chinese',
        subcategory: null,
        name: 'Paneer Chilli Gravy',
        price: 210,
        plateType: 'Full Plate',
      },
    ];

    for (const item of starterItems) {
      const catId = categoryMap.get(item.category);
      if (!catId) continue;
      const subId = item.subcategory ? subcategoryMap.get(`${item.category}:${item.subcategory}`) ?? null : null;
      await prisma.foodItem.create({
        data: {
          categoryId: catId,
          subcategoryId: subId,
          name: item.name,
          gujaratiName: item.gujaratiName ?? null,
          description: item.description ?? null,
          price: item.price,
          plateType: item.plateType,
          isAvailable: true,
        },
      });
    }
  }

  // 5. Expense Categories
  for (const ec of EXPENSE_CATEGORIES) {
    await prisma.expenseCategory.upsert({
      where: { slug: ec.slug },
      update: { name: ec.name, sortOrder: ec.sortOrder },
      create: ec,
    });
  }

  // 6. Restaurant Settings
  await prisma.restaurantSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      restaurantName: 'HotelERP Restaurant',
      tagline: 'Authentic Gujarati, Punjabi, South Indian & Chinese',
      phone: '9876543210',
      address: 'Ahmedabad, Gujarat',
      invoiceFooter: 'Thank you for dining with us!',
      reminderMinutesBefore: 60,
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

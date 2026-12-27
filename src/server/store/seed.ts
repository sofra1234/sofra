import { money } from "@/domain/money";
import type { TableStatus } from "@/domain/tenancy/types";
import type { Store } from "@/server/store/types";
import { hashPassword } from "@/server/auth/password";

/**
 * Demo data.
 *
 * One restaurant, two branches, a floor of tables and a short mezze menu,
 * so the dashboard has something in it the first time it is opened. Only
 * ever loaded into the memory driver.
 *
 * The sign-in details live here, in a seed file, rather than in a README or
 * a chat message — this is the one place anyone should have to look, and it
 * is the one place to change when the demo becomes something real.
 */
export const DEMO_OWNER_EMAIL = "owner@demo.test";
export const DEMO_MANAGER_EMAIL = "manager@demo.test";

/** Overridden by DEMO_PASSWORD when set. Only ever valid against seed data. */
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "sofra-demo-1234";

export async function seedDemoData(store: Store): Promise<void> {
  const existing = await store.getRestaurantBySlug("zaytoun");
  if (existing) {
    return;
  }

  const restaurant = await store.createRestaurant({
    name: "Zaytoun",
    nameArabic: "زيتون",
    slug: "zaytoun",
    currency: "JOD",
    trialDays: 30,
  });

  const rainbow = await store.createBranch(restaurant.id, {
    name: "Rainbow Street",
    nameArabic: "شارع الرينبو",
    city: "Amman",
    addressLine: "Jabal Amman, First Circle",
  });

  const abdoun = await store.createBranch(restaurant.id, {
    name: "Abdoun",
    nameArabic: "عبدون",
    city: "Amman",
    addressLine: "Abdoun Circle",
  });

  // A plausible floor: numbered tables inside, named ones outside.
  const labels = [
    ...Array.from({ length: 14 }, (_, index) => String(index + 1).padStart(2, "0")),
    "Terrace 1",
    "Terrace 2",
    "Bar",
  ];

  // A mid-service floor rather than an empty one: the plan is only
  // worth looking at when the colours differ. Fixed, not random, so the
  // same screen comes back on every instance.
  const busy: Record<string, TableStatus> = {
    "01": "ordered",
    "02": "ordered",
    "03": "paid",
    "05": "seated",
    "07": "ordered",
    "08": "paid",
    "11": "seated",
    "13": "ordered",
    "Terrace 1": "ordered",
    "Bar": "seated",
  };

  for (const label of labels) {
    const table = await store.createTable(restaurant.id, rainbow.id, {
      label,
      seats: label.startsWith("Terrace") ? 6 : label === "Bar" ? 2 : 4,
    });

    const status = busy[label];
    if (status) {
      await store.setTableStatus(restaurant.id, table.id, status);
    }
  }

  for (let index = 1; index <= 10; index += 1) {
    const table = await store.createTable(restaurant.id, abdoun.id, {
      label: String(index).padStart(2, "0"),
      seats: 4,
    });

    if (index === 2 || index === 6) {
      await store.setTableStatus(restaurant.id, table.id, "ordered");
    }
  }

  const menu = [
    {
      name: "Mezze",
      nameArabic: "مقبّلات",
      items: [
        { name: "Hummus", nameArabic: "حمّص", price: 2750 },
        { name: "Mutabbal", nameArabic: "متبّل", price: 2750 },
        { name: "Tabbouleh", nameArabic: "تبّولة", price: 3000 },
        { name: "Warak enab", nameArabic: "ورق عنب", price: 3500 },
        { name: "Fattoush", nameArabic: "فتّوش", price: 3250 },
      ],
    },
    {
      name: "From the grill",
      nameArabic: "من على الفحم",
      items: [
        { name: "Mixed grill", nameArabic: "مشاوي مشكّلة", price: 12500 },
        { name: "Shish taouk", nameArabic: "شيش طاووق", price: 8750 },
        { name: "Kofta", nameArabic: "كفتة", price: 8000 },
        { name: "Lamb chops", nameArabic: "ريش غنم", price: 14000 },
      ],
    },
    {
      name: "Sweets",
      nameArabic: "حلويات",
      items: [
        { name: "Knafeh", nameArabic: "كنافة", price: 4500 },
        { name: "Muhallabia", nameArabic: "مهلبية", price: 3000 },
      ],
    },
    {
      name: "Drinks",
      nameArabic: "مشروبات",
      items: [
        { name: "Mint lemonade", nameArabic: "ليمون بالنعناع", price: 3250 },
        { name: "Arabic coffee", nameArabic: "قهوة عربية", price: 2000 },
        { name: "Fresh orange", nameArabic: "عصير برتقال", price: 3500 },
      ],
    },
  ];

  for (const branch of [rainbow, abdoun]) {
    for (const group of menu) {
      const category = await store.createCategory(restaurant.id, branch.id, {
        name: group.name,
        nameArabic: group.nameArabic,
      });

      for (const item of group.items) {
        await store.createItem(restaurant.id, branch.id, {
          categoryId: category.id,
          name: item.name,
          nameArabic: item.nameArabic,
          // Fils, not piastres: JOD carries three decimal places, so 2750
          // is 2.750 JOD. Getting this wrong by a factor of ten is the
          // classic Jordanian pricing bug.
          price: money(item.price, "JOD"),
        });
      }
    }
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  await store.createStaffAccount(restaurant.id, {
    email: DEMO_OWNER_EMAIL,
    name: "Demo Owner",
    role: "owner",
    passwordHash,
  });

  await store.createStaffAccount(restaurant.id, {
    email: DEMO_MANAGER_EMAIL,
    name: "Demo Manager",
    role: "manager",
    passwordHash,
    branchIds: [rainbow.id],
  });
}

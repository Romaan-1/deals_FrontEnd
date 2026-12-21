import {
  Coffee, UtensilsCrossed, Pizza, Laptop, Smartphone, ShoppingCart, Shirt, Pill, Dumbbell,
  Fuel, Car, Scissors, Baby, House, Gamepad2, Plane, BookOpen, Flower2, PawPrint, Wine, Cake,
  Tag
} from 'lucide-react';

// Іконка категорії за назвою (замість різнокаліберних емодзі)
const CATEGORY_ICON_RULES = [
  [/піц|pizza/i, Pizza],
  [/ресторан|їжа|бургер|суш|food/i, UtensilsCrossed],
  [/кав|кафе|coffee/i, Coffee],
  [/електрон|техн|гаджет|комп/i, Laptop],
  [/мобіл|телефон|зв.яз/i, Smartphone],
  [/супермаркет|продукт|маркет|гастроном/i, ShoppingCart],
  [/одяг|шопінг|взутт|мода/i, Shirt],
  [/аптек|здоров|медиц/i, Pill],
  [/спорт|фітнес|зал/i, Dumbbell],
  [/азс|пальн|заправ/i, Fuel],
  [/авто|машин/i, Car],
  [/краса|салон|перукар|барбер|косметик/i, Scissors],
  [/дит|іграшк/i, Baby],
  [/дім|меблі|ремонт|інтер/i, House],
  [/розваг|ігр|кіно|квест/i, Gamepad2],
  [/подорож|тур|готел|відпоч/i, Plane],
  [/книг|освіт|курс|навчан/i, BookOpen],
  [/квіт/i, Flower2],
  [/тварин|зоо/i, PawPrint],
  [/алког|вино|бар|паб/i, Wine],
  [/кондитер|солод|десерт|пекар/i, Cake]
];

function CategoryIcon({ name = '', size = 16 }) {
  const match = CATEGORY_ICON_RULES.find(([re]) => re.test(name));
  const Icon = match ? match[1] : Tag;
  return <Icon size={size} strokeWidth={2} />;
}

export default CategoryIcon;

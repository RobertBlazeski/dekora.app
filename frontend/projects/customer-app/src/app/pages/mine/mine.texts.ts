const mk = {
  title: 'Моите луѓе и *нарачки*', hello: 'Здраво, {name}.', sub: 'Датумите што се приближуваат ги гледате и на почетната страница.', none0: 'Запишете за кого купувате подароци и кога славите. Кога датумот ќе се приближи, ќе го видите на почетната страница.', addDate: 'Додај датум', add: 'Додај име и датум', edit: 'Измени', noDate: 'Без датум',
  bday: 'Роденден', anniv: 'Годишнина', other: 'Важен датум', today: 'денес', tomorrow: 'утре', inN: 'за {n} дена', gave: 'Веќе подарено:', idea: 'Предлог', gifts: 'Подароци за {name}',
  orders: 'Нарачки', no: 'Нарачка {n}', decor: 'Декорации што ги побаравте', ask: 'Барање {n}', none: 'Тука ќе ги видите нарачките и каде е секоја од нив.', find: 'Имате број на нарачка? Најдете ја', all: 'Сите нарачки', more: 'и уште {n}',
  saved: 'Зачувани подароци', savedAll: 'Сите зачувани',
  coins: '{n} монети', coinsWorth: 'Вредат {d} за следниот подарок.', coinsLeft: 'Уште {n} и можете да ги трошите.', coinsReady: 'Искористете ги при нарачка.', guestS: 'Со профил собирате монети од секоја нарачка и ги трошите на следната. За почеток добивате {n} монети.', up: 'Направете профил', signIn: 'Најава',
  account: 'Профил и монети', profile: 'Мој профил', help: 'Помош и контакт', track: 'Следи нарачка', ig: 'Пишете ни на Instagram', out: 'Одјава', here: 'Имињата, датумите и зачуваните подароци се чуваат само на овој уред.',
};
type T = typeof mk;
const en: T = {
  title: 'My people and *orders*', hello: 'Hello, {name}.', sub: 'You also see the dates that get close on the home page.', none0: 'Write down who you buy gifts for and when you celebrate. When a date gets close, you see it on the home page.', addDate: 'Add a date', add: 'Add a name and a date', edit: 'Change', noDate: 'No date yet',
  bday: 'Birthday', anniv: 'Anniversary', other: 'A day that matters', today: 'today', tomorrow: 'tomorrow', inN: 'in {n} days', gave: 'Already given:', idea: 'A suggestion', gifts: 'Gifts for {name}',
  orders: 'Orders', no: 'Order {n}', decor: 'Decorations you asked for', ask: 'Request {n}', none: 'Your orders will be here, and where each of them is.', find: 'Have an order number? Find it', all: 'All orders', more: 'and {n} more',
  saved: 'Saved gifts', savedAll: 'All saved gifts',
  coins: '{n} coins', coinsWorth: "They're worth {d} on your next gift.", coinsLeft: '{n} more and you can spend them.', coinsReady: 'Use them when you order.', guestS: 'With an account you collect coins from every order and spend them on the next. You start with {n} coins.', up: 'Create an account', signIn: 'Sign in',
  account: 'Account and coins', profile: 'My account', help: 'Help and contact', track: 'Track an order', ig: 'Write to us on Instagram', out: 'Sign out', here: 'Names, dates and saved gifts are kept on this device only.',
};
const sq: T = {
  title: 'Njerëzit dhe *porositë* e mia', hello: 'Përshëndetje, {name}.', sub: 'Datat që afrohen i shihni edhe në ballinë.', none0: 'Shënoni për kë blini dhurata dhe kur festoni. Kur data të afrohet, do ta shihni në ballinë.', addDate: 'Shto datën', add: 'Shto një emër dhe datë', edit: 'Ndrysho', noDate: 'Pa datë',
  bday: 'Ditëlindje', anniv: 'Përvjetor', other: 'Ditë e rëndësishme', today: 'sot', tomorrow: 'nesër', inN: 'për {n} ditë', gave: 'Tashmë dhuruar:', idea: 'Një propozim', gifts: 'Dhurata për {name+}',
  orders: 'Porositë', no: 'Porosia {n}', decor: 'Dekorimet që kërkuat', ask: 'Kërkesa {n}', none: 'Këtu do t’i shihni porositë dhe ku është secila.', find: 'Keni numër porosie? Gjejeni', all: 'Të gjitha porositë', more: 'edhe {n}',
  saved: 'Dhurata të ruajtura', savedAll: 'Shihni të gjitha',
  coins: '{n} monedha', coinsWorth: 'Vlejnë {d} për dhuratën tjetër.', coinsLeft: 'Edhe {n} dhe mund t’i shpenzoni.', coinsReady: 'Përdorini kur porositni.', guestS: 'Me llogari mblidhni monedha nga çdo porosi dhe i shpenzoni në tjetrën. Filloni me {n} monedha.', up: 'Krijoni llogari', signIn: 'Hyni',
  account: 'Llogaria dhe monedhat', profile: 'Llogaria ime', help: 'Ndihmë dhe kontakt', track: 'Gjurmo porosinë', ig: 'Na shkruani në Instagram', out: 'Dilni', here: 'Emrat, datat dhe dhuratat e ruajtura mbahen vetëm në këtë pajisje.',
};
export const MINE = { mk, en, sq };

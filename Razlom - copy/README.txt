РАЗЛОМ: песочница

Играть: открыть razlom.html в браузере (Chrome, Edge, Firefox, Safari). Интернет не нужен.

Изменить и пересобрать:
  npm install
  node build.mjs        -> dist/razlom.html

src/models.js    внешний вид всего: существа, техника, оружие, предметы
src/units.js     существа и их ИИ (список UNITS — здесь добавляются новые)
src/weapons.js   оружие (список WEAPONS)
src/props.js     предметы для стройки (список PROPS)
src/machines.js  техника и турели
src/world.js     карты
src/main.js      управление, меню, волны, сохранения
src/page.html    интерфейс и стили

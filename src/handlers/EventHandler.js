const fs = require('fs');
const path = require('path');
const colors = require('colors');

module.exports = (client) => {
  const eventsPath = path.join(__dirname, '../events');
  const files = fs.readdirSync(eventsPath).filter(f => f.endsWith('.js'));

  let loaded = 0;

  for (const file of files) {
    try {
      const event = require(path.join(eventsPath, file));

      if (event.once) {
        client.once(event.name, (...args) => event.execute(...args, client));
      } else {
        client.on(event.name, (...args) => event.execute(...args, client));
      }

      loaded++;
    } catch (err) {
      console.error(colors.red(`[EVT] Failed to load ${file}:`), err.message);
    }
  }

  console.log(colors.cyan(`[EVT] Loaded ${loaded} events successfully.`));
};

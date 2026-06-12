const fs = require('fs');
const path = require('path');
const colors = require('colors');

module.exports = (client) => {
  const commandsPath = path.join(__dirname, '../commands');
  const categories = fs.readdirSync(commandsPath);

  let loaded = 0;
  client.slashCommandsData = [];
  const slashNames = new Set();

  for (const category of categories) {
    const categoryPath = path.join(commandsPath, category);
    if (!fs.statSync(categoryPath).isDirectory()) continue;

    const files = fs.readdirSync(categoryPath).filter(f => f.endsWith('.js'));

    for (const file of files) {
      try {
        const exported = require(path.join(categoryPath, file));

        // If the file exports multiple commands as properties
        const commandsToLoad = exported.name ? [exported] : Object.values(exported).filter(obj => typeof obj === 'object' && obj.name);

        for (const command of commandsToLoad) {
          if (!command.name) continue;
          
          command.category = category; // Ensure category is set
          client.commands.set(command.name, command);

          if (command.aliases && Array.isArray(command.aliases)) {
            for (const alias of command.aliases) {
              client.aliases.set(alias, command.name);
            }
          }

          // Slash Command Data (Prevent Duplicates)
          if (command.slashData && !slashNames.has(command.name)) {
            client.slashCommandsData.push(command.slashData.toJSON());
            slashNames.add(command.name);
          }

          loaded++;
        }
      } catch (err) {
        console.error(colors.red(`[CMD] Failed to load ${file}:`), err.message);
      }
    }
  }

  console.log(colors.cyan(`[CMD] Loaded ${loaded} commands successfully.`));
};

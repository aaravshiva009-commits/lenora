const mongoose = require('mongoose');
const colors = require('colors');

module.exports = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.warn(colors.yellow('[DB] ⚠️ MONGO_URI not found in .env. Premium features will not be saved permanently.'));
    return;
  }

  try {
    await mongoose.connect(uri);
    console.log(colors.green('[DB] 🟢 Connected to MongoDB successfully.'));
  } catch (err) {
    console.error(colors.red('[DB] 🔴 MongoDB connection error:'), err.message);
    if (err.message.includes('IP address is not whitelisted') || err.message.includes('Could not connect to any servers')) {
      console.log(colors.yellow('[DB] 💡 Tip: Make sure your current IP address is whitelisted in MongoDB Atlas Network Access.'));
    }
  }
};

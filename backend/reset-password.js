const bcrypt = require("bcryptjs");

async function main() {
  const newPassword = "Owner@12345";

  const passwordHash = await bcrypt.hash(newPassword, 12);

  console.log(passwordHash);
}

main();
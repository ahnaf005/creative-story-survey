import { hash, truncates } from "bcryptjs";
import { run } from "./lib/run";

run(async () => {
  const [password, ...extra] = process.argv.slice(2);
  if (!password || extra.length)
    throw new Error('Usage: npm run hash-password -- "<password>" (quote it if it has spaces)');
  if (truncates(password)) throw new Error("Password is too long: bcrypt only uses the first 72 bytes.");
  console.log(Buffer.from(await hash(password, 12)).toString("base64"));
});

// Creates the admin user, or sets a new password for an existing one, without showing the password.
// Run on your computer: npm run create-user -- <username>
// It asks for the password twice (nothing is shown while you type) and stores only a hash of it.
// Every device logged in to the admin panel is logged out when the password changes.
import { config } from 'dotenv';
import readline from 'readline';

config({ path: '.env.local' });

function askHidden(question: string) {
  return new Promise<string>((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const output = rl as unknown as { _writeToOutput: (text: string) => void };
    let hidden = false;
    output._writeToOutput = (text: string) => {
      if (!hidden) process.stdout.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    hidden = true;
  });
}

async function main() {
  const name = process.argv[2]?.trim();
  if (!name) {
    console.error('Usage: npm run create-user -- <username>');
    process.exit(1);
  }

  const { default: prisma } = await import('../src/lib/prisma');
  const { hashPassword, newPasswordProblem } = await import('../src/lib/password');

  try {
    const password = await askHidden('New password: ');
    const problem = newPasswordProblem(password);
    if (problem) throw new Error(problem);
    if ((await askHidden('Same password again: ')) !== password) throw new Error('The two passwords are not the same.');

    const hashed = await hashPassword(password);
    const existing = await prisma.user.findMany({ where: { name }, select: { id: true } });

    if (existing.length > 0) {
      await prisma.user.updateMany({ where: { name }, data: { password: hashed } });
      console.log(`Password changed for "${name}".`);
    } else {
      await prisma.user.create({ data: { name, password: hashed } });
      console.log(`Admin user "${name}" created.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});

const fs = require('fs');
const path = require('path');

const srcDir = path.resolve(__dirname, '..', 'backend');
const destDir = path.resolve(__dirname, 'backend');

// Solo copiar backend dentro de frontend/backend cuando se empaqueta en Vercel Serverless
if (process.env.VERCEL && fs.existsSync(srcDir)) {
  console.log('Copying backend into frontend/backend for Vercel bundling...');
  try {
    fs.cpSync(srcDir, destDir, { recursive: true });
    fs.writeFileSync(
      path.join(destDir, 'package.json'),
      JSON.stringify({ type: 'commonjs' }, null, 2)
    );
    console.log('Backend copied and CommonJS package.json created successfully.');
  } catch (err) {
    console.error('Error copying backend:', err.message);
  }
}

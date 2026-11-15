import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  ensureUploadDirs,
  copyDiagramAsset,
  getUploadDirs,
} from '../services/questionImport.service';

describe('Asset Storage & Static Serving Tests', () => {
  const tempDir = path.join(os.tmpdir(), 'cbt-asset-storage-test-' + Date.now());
  const dummyFile = path.join(tempDir, 'dummy_diagram.png');
  const dummyContent = 'fake-png-binary-content-12345';

  before(() => {
    fs.mkdirSync(tempDir, { recursive: true });
    fs.writeFileSync(dummyFile, dummyContent);
  });

  after(() => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  });

  test('ensureUploadDirs creates uploads and uploads/diagrams directories', () => {
    ensureUploadDirs();
    const { uploadsDir, diagramsDir } = getUploadDirs();
    assert.ok(fs.existsSync(uploadsDir), 'uploads directory must exist');
    assert.ok(fs.existsSync(diagramsDir), 'uploads/diagrams directory must exist');
  });

  test('copyDiagramAsset copies dummy image and returns relative URL with forward slashes', async () => {
    const targetFilename = `test_q1_${Date.now()}.png`;
    const resultUrl = await copyDiagramAsset(dummyFile, targetFilename);

    assert.equal(resultUrl, `/uploads/diagrams/${targetFilename}`);

    // Check that target file exists on disk
    const { diagramsDir } = getUploadDirs();
    const destinationPath = path.join(diagramsDir, targetFilename);
    assert.ok(fs.existsSync(destinationPath), 'destination file must exist on disk');
    assert.equal(fs.readFileSync(destinationPath, 'utf8'), dummyContent);

    // Clean up created test asset
    try {
      fs.unlinkSync(destinationPath);
    } catch {
      // ignore
    }
  });

  test('copyDiagramAsset sanitizes filename to prevent directory traversal', async () => {
    const maliciousName = '../../traversal_test.png';
    const resultUrl = await copyDiagramAsset(dummyFile, maliciousName);

    assert.ok(resultUrl, 'resultUrl should be returned');
    assert.ok(!resultUrl.includes('..'), 'URL must not contain path traversal dots');
    assert.match(resultUrl, /^\/uploads\/diagrams\/[a-zA-Z0-9._-]+$/);

    const { diagramsDir } = getUploadDirs();
    const baseName = path.basename(resultUrl);
    const destinationPath = path.join(diagramsDir, baseName);
    assert.ok(fs.existsSync(destinationPath), 'destination file must exist in diagramsDir');

    // Clean up
    try {
      fs.unlinkSync(destinationPath);
    } catch {
      // ignore
    }
  });

  test('copyDiagramAsset returns null gracefully for non-existent source file', async () => {
    const nonExistentFile = path.join(tempDir, 'does_not_exist_404.png');
    const result = await copyDiagramAsset(nonExistentFile, 'ignored.png');
    assert.equal(result, null);
  });

  test('copyDiagramAsset derives sanitized filename from sourcePath if targetFilename not provided', async () => {
    const resultUrl = await copyDiagramAsset(dummyFile);
    assert.ok(resultUrl);
    assert.match(resultUrl, /^\/uploads\/diagrams\/dummy_diagram\.png$/);

    const { diagramsDir } = getUploadDirs();
    const baseName = path.basename(resultUrl);
    const destinationPath = path.join(diagramsDir, baseName);
    assert.ok(fs.existsSync(destinationPath));

    try {
      fs.unlinkSync(destinationPath);
    } catch {
      // ignore
    }
  });

  test('Express app statically serves files under /uploads', async () => {
    process.env.NODE_ENV = 'test';
    const { default: app } = await import('../app');
    assert.ok(app, 'Express app should be exported');

    // Create a dummy file in diagrams dir
    const { diagramsDir } = getUploadDirs();
    const testFileName = `serve_test_${Date.now()}.txt`;
    const testFilePath = path.join(diagramsDir, testFileName);
    fs.writeFileSync(testFilePath, 'static-serve-success');

    const server = app.listen(0);
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    try {
      const response = await fetch(`http://127.0.0.1:${port}/uploads/diagrams/${testFileName}`);
      assert.equal(response.status, 200, 'HTTP response status should be 200');
      const body = await response.text();
      assert.equal(body, 'static-serve-success', 'Response body should match file content');
    } finally {
      server.close();
      try {
        fs.unlinkSync(testFilePath);
      } catch {
        // ignore
      }
    }
  });
});

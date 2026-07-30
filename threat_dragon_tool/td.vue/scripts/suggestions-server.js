#!/usr/bin/env node
require('dotenv').config();
const http = require('http');
const { exec, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = process.env.SUGGESTIONS_SERVER_PORT || 5001;
const DEFAULT_CWD =
    process.env.ADD_SUGGESTIONS_DIR ||
    path.resolve(__dirname, '..', 'dragon-gpt-add-suggestions');

console.log('ADD_SUGGESTIONS_DIR from env:', process.env.ADD_SUGGESTIONS_DIR);

// Optional extra base directories to search for relative diagram filenames
const extraBases = (process.env.ADD_SUGGESTIONS_BASEDIRS || '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

function candidatesForSearch() {
    const cwd = process.cwd();
    const repoRoot = path.resolve(__dirname, '..');
    return [
        ...extraBases,
        cwd,
        repoRoot,
        path.join(repoRoot, '..'),
        path.join(repoRoot, 'ThreatDragonModels'),
        path.join(repoRoot, '..', 'ThreatDragonModels'),
        path.join(repoRoot, 'td.vue'),
        path.join(repoRoot, '..', 'td.vue'),
    ];
}

function findDiagramAbsolute(diagramPath) {
    if (!diagramPath) return null;
    // Already absolute
    if (path.isAbsolute(diagramPath) || /^[A-Za-z]:\\/.test(diagramPath)) {
        return fs.existsSync(diagramPath) ? diagramPath : null;
    }

    // If contains separators, resolve relative to cwd first
    if (diagramPath.includes('\\') || diagramPath.includes('/')) {
        const cand = path.resolve(process.cwd(), diagramPath);
        if (fs.existsSync(cand)) return cand;
    }

    for (const base of candidatesForSearch()) {
        try {
            const cand = path.resolve(base, diagramPath);
            if (fs.existsSync(cand)) return cand;
        } catch (e) {
            // ignore
        }
    }
    return null;
}

const server = http.createServer((req, res) => {
    // Log all incoming requests
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);

    // Add CORS headers so browser fetches from localhost:8080 succeed
    res.setHeader(
        'Access-Control-Allow-Origin',
        process.env.SUGGESTIONS_CORS_ORIGIN || '*'
    );
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Handle preflight
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    if (req.method !== 'POST' || req.url !== '/run') {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not found' }));
        return;
    }

    let body = '';
    req.on('data', (chunk) => {
        body += chunk;
    });
    req.on('end', () => {
        console.log('POST /run handler start');
        process.nextTick(() => {});
        try {
            const payload = body ? JSON.parse(body) : {};
            let diagramPath = payload.diagramPath;
            console.log('Request payload:', payload);
            // Force a hardcoded path for quick testing when requested
            if (process.env.FORCE_HARDCODE === '1') {
                diagramPath =
                    process.env.DEBUG_HARDCODE_PATH ||
                    'C:\\Users\\ivarh\\Documents\\master-thesis-Ivar\\dragon-gpt_auto-integrated-reply\\diagrams\\example\\iot_demo_test.json';
                console.log(
                    'FORCE_HARDCODE active, using diagramPath =',
                    diagramPath
                );
            } else if (!diagramPath && process.env.DEBUG_HARDCODE_PATH) {
                // optional debug override
                diagramPath = process.env.DEBUG_HARDCODE_PATH;
                console.log('Using DEBUG_HARDCODE_PATH:', diagramPath);
            }
            if (!diagramPath) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'diagramPath required' }));
                return;
            }

            // Try to resolve an absolute path for the diagram
            const abs = findDiagramAbsolute(diagramPath);
            if (!abs)
                console.warn('Could not resolve diagram path:', diagramPath);
            else console.log('Resolved diagram absolute path:', abs);

            const cwd = process.env.ADD_SUGGESTIONS_DIR || DEFAULT_CWD;

            let cmd = process.env.ADD_SUGGESTIONS_CMD;
            if (cmd) {
                // Append the absolute path (or original) if not included
                if (abs && !cmd.includes(abs)) cmd = `${cmd} "${abs}"`;
                else if (!abs && !cmd.includes(diagramPath))
                    cmd = `${cmd} "${diagramPath}"`;
            } else {
                // Default command per README: run main.py with Ollama
                const toolMain = path.join(cwd, 'main.py');
                const argPath = abs || diagramPath || '';
                cmd = `python "${toolMain}" -l -b ollama --local_llm_model "ollama:llama3.2" "${argPath}"`;
            }

            // If an explicit shell command was provided via ADD_SUGGESTIONS_CMD
            // use exec (allows arbitrary commands); otherwise spawn python
            // directly to avoid shell/cmd.exe quoting issues on Windows.
            if (process.env.ADD_SUGGESTIONS_CMD) {
                console.log(
                    'Running shell command (from ADD_SUGGESTIONS_CMD):',
                    cmd
                );
                exec(
                    cmd,
                    { cwd, windowsHide: true },
                    (error, stdout, stderr) => {
                        if (stdout) console.log('command stdout:', stdout);
                        if (stderr) console.error('command stderr:', stderr);
                        if (error) console.error('command error:', error);

                        const tryRead = abs || diagramPath;
                        fs.readFile(tryRead, 'utf8', (readErr, data) => {
                            if (readErr)
                                console.error(
                                    'Failed to read diagram after command:',
                                    readErr
                                );
                            else
                                console.log(
                                    'Read diagram file after run, length:',
                                    data.length
                                );

                            const status = error ? 500 : 200;
                            res.writeHead(status, {
                                'Content-Type': 'application/json',
                            });
                            res.end(
                                JSON.stringify({
                                    error: error ? String(error.message) : null,
                                    stdout: stdout || '',
                                    stderr: stderr || '',
                                    modelJson: readErr ? null : data || null,
                                })
                            );
                        });
                    }
                );
            } else {
                // Spawn python directly
                const argPath = abs || diagramPath || '';
                const args = [
                    '-u',
                    path.join(cwd, 'main.py'),
                    '-l',
                    '-b',
                    'ollama',
                    '--local_llm_model',
                    'ollama:llama3.2',
                    argPath,
                ];
                console.log(
                    'Spawning python with args:',
                    args.join(' '),
                    'cwd=',
                    cwd
                );

                // choose python executable: env override, then 'python', then 'py'
                const pythonExec = process.env.PYTHON_EXEC || 'python';
                let child = spawn(pythonExec, args, { cwd, windowsHide: true });
                let stdout = '';
                let stderr = '';
                if (child.stdout)
                    child.stdout.on('data', (d) => {
                        stdout += d.toString();
                        process.stdout.write(d);
                    });
                if (child.stderr)
                    child.stderr.on('data', (d) => {
                        stderr += d.toString();
                        process.stderr.write(d);
                    });
                child.on('error', (err) => {
                    console.error('spawn error:', err);
                    // try fallback to 'py' on Windows
                    if (err && err.code === 'ENOENT') {
                        try {
                            console.log("Falling back to 'py' launcher");
                            child = spawn('py', args, {
                                cwd,
                                windowsHide: true,
                            });
                            if (child.stdout)
                                child.stdout.on('data', (d) => {
                                    stdout += d.toString();
                                    process.stdout.write(d);
                                });
                            if (child.stderr)
                                child.stderr.on('data', (d) => {
                                    stderr += d.toString();
                                    process.stderr.write(d);
                                });
                        } catch (e) {
                            console.error('Fallback spawn failed:', e);
                        }
                    }
                });
                child.on('close', (code, signal) => {
                    console.log('child process exited with', code, signal);
                    const tryRead = abs || diagramPath;
                    fs.readFile(tryRead, 'utf8', (readErr, data) => {
                        if (readErr)
                            console.error(
                                'Failed to read diagram after command:',
                                readErr
                            );
                        else
                            console.log(
                                'Read diagram file after run, length:',
                                data.length
                            );

                        const status = code === 0 ? 200 : 500;
                        res.writeHead(status, {
                            'Content-Type': 'application/json',
                        });
                        res.end(
                            JSON.stringify({
                                error: code === 0 ? null : `exit ${code}`,
                                stdout: stdout || '',
                                stderr: stderr || '',
                                modelJson: readErr ? null : data || null,
                            })
                        );
                    });
                });
            }
        } catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: e.message }));
        }
    });
});

server.listen(PORT, () =>
    console.log(`Suggestions server listening on http://localhost:${PORT}`)
);

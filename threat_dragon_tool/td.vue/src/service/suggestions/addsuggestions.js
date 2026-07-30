/**
 * Run the external suggestions tool on a given diagram file.
 *
 * The command and working directory can be overridden with environment variables:
 * - ADD_SUGGESTIONS_CMD : full command to execute (will be run by the shell)
 * - ADD_SUGGESTIONS_DIR : working directory for the command
 *
 * If not provided, this will attempt to run a sensible default using the
 * repository path you supplied in the request.
 *
 * @param {string} diagramPath Absolute path to the diagram JSON file to pass to the tool.
 * @returns {Promise<{stdout:string, stderr:string}>}
 */
export const addSuggestions = (
    diagramPath = 'C:\\Users\\ivarh\\Documents\\master-thesis-Ivar\\dragon-gpt_auto-integrated-reply\\diagrams\\example\\iot_demo_test.json'
) => {
    return new Promise((resolve, reject) => {
        // Attempt to load child_process at runtime only. Using eval('require')
        // prevents bundlers from trying to include Node built-ins in the web bundle.
        let exec;
        try {
            // eslint-disable-next-line no-eval
            const childProcess = eval('require')('child_process');
            exec = childProcess.exec;
        } catch (e) {
            // In browser builds `require` is not available. Fall back to calling
            // a local suggestions server (started separately) which will execute
            // the Python tool. The server listens by default on port 5001.
            const port = process.env.SUGGESTIONS_SERVER_PORT || 5001;
            const url =
                process.env.ADD_SUGGESTIONS_URL ||
                `http://localhost:${port}/run`;

            // Use fetch (browser) to POST to the local server
            if (typeof fetch === 'undefined') {
                return reject(
                    new Error(
                        'addSuggestions must be run in Node/Electron or with a local suggestions server available'
                    )
                );
            }

            fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ diagramPath }),
            })
                .then((resp) => resp.json())
                .then((data) => {
                    if (data.error) return reject(data);
                    return resolve({
                        stdout: data.stdout,
                        stderr: data.stderr,
                    });
                })
                .catch((err) => reject(err));
            return;
        }

        const defaultDir =
            'C:\\Users\\ivarh\\Documents\\master-thesis-Ivar\\dragon-gpt_auto-integrated-reply';
        const cwd = process.env.ADD_SUGGESTIONS_DIR || defaultDir;

        // If the caller provided a full command via env, use that and append the diagram path.
        let cmd = process.env.ADD_SUGGESTIONS_CMD;
        if (cmd) {
            // ensure the diagram path is appended if the command doesn't include it
            if (!cmd.includes(diagramPath)) {
                cmd = `${cmd} "${diagramPath}"`;
            }
        } else {
            // Fallback default command: call the Python-based tool as described in
            // the repository README. This runs the main interface using Ollama.
            // If you prefer the converter only, set ADD_SUGGESTIONS_CMD to
            // something like: python ./converter.py "<path>"
            cmd = `python "${cwd}\\main.py" -l -b ollama --local_llm_model "ollama:llama3.2" "${diagramPath}"`;
        }

        const child = exec(
            cmd,
            { cwd, windowsHide: true },
            (error, stdout, stderr) => {
                if (error) {
                    // include stdout/stderr for debugging
                    return reject({ error, stdout, stderr });
                }
                return resolve({ stdout, stderr });
            }
        );

        // Forward child output to the parent process (useful during dev)
        if (child.stdout) child.stdout.pipe(process.stdout);
        if (child.stderr) child.stderr.pipe(process.stderr);
    });
};

export default addSuggestions;

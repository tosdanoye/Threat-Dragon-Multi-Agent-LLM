# Dragon-GPT Demp
This folder contains the environemnt used to make dragon-gpt work locally (for me). The initial bit of this README comes from the [Dragon-GPT repository](https://github.com/LuizBoina/dragon-gpt) just to keep the general innstallation info here, but go down to **Making it work for me** to find the stuff I did.

<p align="center">
  <img src="./img/logo.png">
  <p align="center">An automatic OpenAI-powered threat modeling analysis based on OWASP Threat Dragon diagram</p>
  <p align="center">
    <a href="/LICENSE.md">
      <img src="https://img.shields.io/badge/license-MIT-blue.svg">
    </a>
  </p>
</p>

---

## General Updates

- [Update on 27/10/23] Add Support to Local LLM, the Llama 2, so you don't need an OpenAI account. The results using Llama may be inferior and slower than ChatGPT but at least it's free. :grin:

### Summary

Dragon-GPT is an AI-powered tool that automatically does the threat modeling analysis on the diagram made using the OWASP Threat Dragon modeling software. It uses the OpenAI API, so you need to have a valid account for their tokens to use on each program call, and the JSON file generated when you save/export an OWASP Threat Dragon project (generally saved in td.vue folder).

The program itself is pretty simple, it extracts every relevant information on the JSON file, like the diagram model and components used on the modeling, and transforms it into a human-readable sentence. After that, the sentence is send via OpenAI API, and the result of the analysis is printed. By default, it uses `chatgpt-3.5-turbo` but you can change that via parameter to another model like the `chatgpt-4`.

---

### Download and install

```bash
  # Download the project
  $ git clone https://github.com/LuizBoina/dragon-gpt.git && cd dragon-gpt
    
  # Install deps (Developed using Python 3.10)
  $ pip install -r requirements.txt

  # Set OPENAI_KEY variable on .env file (Required only when using chatgpt)
  OPENAI_KEY=<your_openai_key>

  # Run using ChatGPT
  $ python main.py diagram/basic_scenario.json

  # Local run
  # You can choose whether to run locally with llama_cpp or ollama.
  
  # Llama_cpp: you will need a gguf model, available at https://huggingface.co/TheBloke/Llama-2-7B-GGUF/tree/main,
  # or just skip this step to install automatically the default used in this project, the llama-2-7b.Q8_0.gguf.
  # This default model uses 7Gb on disk and 10GB of RAM when running, but more powerful models are available in the repository cited.
  # The model file should be placed on /utils/local_llm/model

  # Run using llama_cpp (llama 2 default)
  $ python main.py -l diagram/basic_scenario.json

  # Ollama: you can provide the model with --local_llm_model and the base url with --local_llm_base_url.

  # Run using ollama (llama3.3:70b default, it must be present within Ollama models)
  $ python main.py -l diagram/basic_scenario.json -b "ollama"
```

---

### Usage

```
usage: main.py [-h] [--api_key API_KEY] [--model MODEL] [--output OUTPUT] [--use_local_llm] [--local_llm_backend] [--local_llm_model] [--local_llm_base_url] [--n_ctx N_CTX] filename

Dragon-GPT is a CLI program that makes an automatic threat analysis using Chat-GPT on a given scenario produced using OWASP Threat Dragon.

positional arguments:
  filename              Path to the diagram (json format expected)

options:
  -h, --help            show this help message and exit
  --api_key API_KEY, -k API_KEY
                        Pass the key as a parameter or set it in .env file
  --model MODEL, -m MODEL
                        AI Model to be used by OpenAI API (default: gpt-3.5-turbo)
  --output OUTPUT, -o OUTPUT
                        Export the response from OpenAI to a txt file
  --use_local_llm, -l   Set to true if you want to use a local LLM
  --n_ctx N_CTX, -c N_CTX
                        (Recommended when using local LLM) Number of tokens the LLM uses for context, generally high numbers (>2048) gives longer
                        responses but takes more time.
  --local_llm_backend {ollama,llama_cpp}, -b {ollama,llama_cpp}
                        Backend for local LLM: 'ollama' or 'llama_cpp' (default: llama_cpp)
  --local_llm_model LOCAL_LLM_MODEL
                        Model name for local LLM backend (default: ollama:llama3.3:70b)
  --local_llm_base_url LOCAL_LLM_BASE_URL
                        Base URL for Ollama backend (default: http://localhost:11434)
```

---

### Contribution

As an open-source project, feel welcome to open a pull request to improve this project or ask a question and I'll help you as soon as possible.

---

### License

This work is licensed under [MIT License.](/LICENSE.md)


## Making it work for me
For me, the default option did not work, so I had to install Ollama 3.2. There are already converted models under diagram/examples. I also used a venv environment to make it work for me, but that might not be necessary. 

### Setup
You can choose whether or not to use a virtual environment or not. If you do, create a virtual environment in the dragon-gpt_demo folder (as this is gitignored here) with the command
```bash
python -m venv .venv 
```

Then, activate it. For windows, this is done with the command
```bash
.\.venv\Scripts\Activate.ps1    
```

Deactivate at any time by writing
```bash
deactivate
```

To install all requirements, use the command
```bash
pip install -r .\requirements.txt
```

If that doesnt work, just make sure to run this command to install the most crucial requirements
```
pip install langchain==0.3.25 langchain-core==0.3.63 langchain-ollama==0.3.3 ollama==0.5.1 python-dotenv==1.0.0 openai
```

To install Ollama, first use winget (might be different on other operating systems)
```bash
winget install ollama.ollama
```

Then, pull the model (I used 3.2)
```
ollama pull llama3.2
```

### The converter
To use the converter on a model, use the following command from the dragon-gpt_demo folder
```
python .\converter.py <PATH/TO/FILE>
```

### Command for interacting with Ollama
From the same folder as above, use
```
python .\main.py -l -b ollama --local_llm_model "ollama:llama3.2" <PATH/TO/FILE>
```
If using a different model, change the parameters defining the model to match the one you are using. Also, see **Usage** for a detailed look at the possible flags. 

You can also make it go through each component individually by using
```
python .\main.py -l -b ollama --local_llm_model "ollama:llama3.2" <PATH/TO/FILE> -i
```

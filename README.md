# OWASP Threat-Dragon with Multi-Agent LLM Features

Developer: Ivar Heggøy Nesheim

Original repository for this project can be found here: https://github.com/Ivhene/Threat-Dragon-LLM-suggestions

# LLM Suggestions Guide
This guide is meant to help you get started with using LLM Suggestions in Threat Dragon. This guide is split into four parts: Introduction, Installation, How to use and Demo videos. There is also a section with some additional notes that is helpful right now, but will not be required later. 

## Introduction
This project has been carried out as part of a joint master thesis at Western Norway University of Applied Sciences and University of Bergen. The purpose of the thesis is to study different strategies for LLM-based threat modeling. The different strategies included in this project is divided into three different categories, threat modeling target, prompting style and frameworks. 

### Threat modeling target
This integration has two types of targeting: Single vs Full diagram. When using single, the LLM will be instructed to only make threats targetting a specific element in your diagram. When using full diagram, the LLM is instructed to make suggestions for every element you have in your diagram. 

### Prompting style
When prompting the LLMs, you can choose between just sending the diagram JSON or an automatically generated text prompt about your diagram context. In single mode, the JSON prompt will include only the relevant parts of your diagram JSON, while in full mode it will send everything. Similarly, when using text prompt in single mode, the prompt will be automatically built based on relevant parts of your diagram, while in full mode it will describe your entire diagram.

### Frameworks
There are two frameworks that are part of this integration: Basic and LLM Council. With the basic integration, the application will send one request to one LLM, and immediately return the list of suggestions that the model generated. With LLM Council, the prompt will be sent to multiple LLMs (or the same one multiple times). All of the models will then generate suggestions. A selected chairman LLM then goes through the list of suggestions made by each model and filters/merges the duplicate suggestions, before returning a finalized list of suggestions. Each LLM in the council is then asked to rate the suggestions between 0-1 based on four metrics: target fit (is this suggestion mainly about this component), responsibility fit (is this element responsible for the mitigation), context support (is the suggestion supported by the provided context) and threat centrality (is the suggestion centered around the target component, or is it centered either a flow or another component). Once all models have given their own individual ratings, the application will calculate the average rating score for each suggestion, before the suggestions are shown to the user. When using LLM council, you also have an option to use roles. With roles, you can instruct each member of the LLM council to use a specific viewpoint when generating and/or rating suggestions, such as Software developer, System architect, Security engineer and End user. 

<img width="877" height="415" alt="image" src="https://github.com/user-attachments/assets/256fbeed-14bb-4b62-a8eb-0da01a64cd6b" />

## Temporary additional note (IMPORTANT)
There is currently a lack of feedback when things go wrong during execution. If you are only testing out for the first time, I would recommend running in development mode and keep an eye on the server side log during excecution (as it will show any errors that could come from incorrect model configuration). Current project root is the threat_dragon_llm_integration folder (will be moved to a single repository later). You are required to run the server backend, but you can use the desktop version instead of the web interface as long as the server is running locally.

## Installation
To get started, you need to first clone this repository. Once cloned, you need to create a .env file at the root of the project. Follow the instructions in the [official documentation](https://www.threatdragon.com/docs/configure/configure.html) to fill in this file. Run the command below to install all the dependencies this project require.
```bash
npm install
```

Once you have configured your .env file, you can start the application. For windows, you need to start the frontend and backend separately in development mode by running the following commands in a terminal at the root of the project
```bash
npm run dev:server
```
```bash
npm run dev:vue
```
For MacOS or Linux, you can start both at the same time by running the following command at the root of the project
```
npm start
```
If you want to run the application in development mode on MacOS or Linux, follow the instructions on Windows mode. To stop the application from running on MacOS or Linux, use
```
npm stop
```
On Windows, or in development mode, you need to terminate the running process.

## How to use
### Prerequisite
Before you start using llm suggestions, you need to create the data flow diagram that you want to generate suggestions for. Also make sure to check the relevant properties and describe your elements in order to improve the relevancy of the suggestions. 

You also need to make sure you have access to at least one supported LLM. Currently the supported providers are Anthropic, Ollama and OpenAI. Ollama supports both local and cloud models. You will need an API key for cloud models, unless you have configured a different way of interacting with the LLMs (follow instructions from your provider on this). 

### Configuration
To start configuring your LLM suggestions, open the right hand side panel (either by clicking on a panel or the arrow). 

<img width="1287" height="620" alt="image" src="https://github.com/user-attachments/assets/f6e62604-3c95-4a9f-ab79-c39db246e224" />

Then, click on the LLM Settings tab. You should now see the following settings.

<img width="374" height="454" alt="image" src="https://github.com/user-attachments/assets/23eb2741-6721-432c-8a19-d68226c95288" />

First, you can choose the suggestions mode you want to use. Your alternatives are either LLM Council (single element), LLM Council (full diagram), Basic (single element) and Basic (full diagram). You can also check the box for using JSON rather than text prompt. See introduction for what each mode means.

At the bottom of the settings is where you will be configuring your models. When you click on Add LLM a dialog will appear, initially looking like below.

<img width="590" height="213" alt="image" src="https://github.com/user-attachments/assets/529e3ba8-aec5-48a0-aa94-d6c8d4cccb03" />

This shows the form for configuring an Ollama model. If you want to configure for a different provider, just select another provider in the provider section, and the form will change accordingly.

<img width="587" height="284" alt="image" src="https://github.com/user-attachments/assets/fbc090d2-2a01-42fd-93b1-027ff742e08f" />

For model name, you input the name of the model according to the API you want to use. If you encounter errors, with some models, double check that you are using the correct model name. You can also set the temperature you want your model to use. Your defined temperature will only be used for generating suggestions, other requests will use a hardcoded temperature to avoid to much variance. Temperature can be set to any value between 0 and 2. Core logic uses 0,1. 

For Ollama, you can check a checkbox that says "Model runs locally". By checking this, you tell the application that you are using a local model, which will limit the amount of concurrent requests it send to just 1 at a time to avoid overworking your system. If you are ok with an additional model running concurrently locally, you can either use a local IP address or just not check this attribute to run two models concurrently on your system. If you are using a local model hosted on a different computer, you can still keep "Model runs locally" checked, and it will also limit the concurrency on that specific baseURL. This means that you can run two local models on two seperate systems concurrently, while still limiting only 1 concurrent model request on each system. 

For all models, you can check that you are using a custom baseURL and API key. The default baseURL will depend on the provider. Ollama will set this to localhost:11434, while OpenAI and Anthropic will by default point to their respective API endpoints. If you want to use a different URL to this, for example if you have a configured proxy you go through or you have a local model on a different computer, then check this box and provide your baseURL. For any model, if you need an API key to access the models, check the box and provide the API key. 

Once you have configured a model, it will be listed under the configured models.

<img width="352" height="283" alt="image" src="https://github.com/user-attachments/assets/c499e08e-85f1-4869-a239-4fc1e8bd5a0b" />

Here, you can edit or remove models at any point. If you want to save your models to use them again in the future, you can click on save models. This will save the models to a json file as they are stored in the application state. Note that your API key will NOT be included when you save your settings. If you are confortable with your API key being in the JSON file, you can add it yourself by editing the file, however by default it is not included. You can import models from a json file when you load into a session. Importing will override any models currently configured, so you should import first. If you import a model that requires an API key, you will need to edit that model to add the API key back (unless you have manually added it to the file). 

Once you have configured models, you can either configure your LLM Council, or the model you want to use for Basic mode (based on your selected suggestions mode). For basic mode, all you need to do is select a model from the dropdown, and you are good to go.

<img width="349" height="95" alt="image" src="https://github.com/user-attachments/assets/f92009e1-e459-4ed0-9f24-3fdb15d96676" />

For LLM Council, you can add as many models as you want by selecting, then pressing add.

<img width="356" height="99" alt="image" src="https://github.com/user-attachments/assets/f29b3a22-c4b8-40cf-9823-53bc121d8276" />

You can also check use roles to activate using roles, at which point you can select whether to use roles for both making and rating suggestions, only making suggestions or only rating suggestions. Your added council members will be listed like this.

<img width="356" height="241" alt="image" src="https://github.com/user-attachments/assets/3ee99117-766f-4f0e-85f9-cb428016b32a" />

The model selected by the radio attribute is the model elected as chairman. The only difference between a chairman and a normal council member is that the chairman will be the ONLY model responsible for removing/merging duplicated suggestions. You can decide yourself if you want to go with your cheapest model, strongest model, or just a randomly selected model. The deduplication will be split into threat categories (and with full mode, also split into components), so there will be many smaller request, rather than one large request. If you are using roles, you will have the ability to select from predefined roles in front of each member.

<img width="357" height="383" alt="image" src="https://github.com/user-attachments/assets/d1f2bae3-8572-4db1-a2be-236d7b6b14f6" />

### Generating suggestions
Once all of your settings are configured, you can click on the suggestions tab and then click the add suggestions button. You will need to be clicked on an element no matter if you are in single or full mode for the button to appear. 

<img width="363" height="281" alt="image" src="https://github.com/user-attachments/assets/76d9d271-83b7-4ca3-84c4-b5ec9da4fd86" />

You will get a popup which will show the diagram context part of the prompt that is about to be sent to the LLM (will not include output guidance or task description). You can verify here that all of the context is correct before you click on generate suggestions. If anything seems weird with your prompt, please check the element properties, or alternatively write some notes about the elements in the description box. 

### Adding suggestions as threats
After suggestions have been generated, they will appear in the suggestions tab. If you are using LLM council, they will be colour coded and have the LLM rating as a percentage on them, otherwise they will just be plain white.

<img width="359" height="568" alt="image" src="https://github.com/user-attachments/assets/3a885ae5-6c54-456b-95df-a5259816e3ae" />

You can open a suggestion by clicking on the title. This will open a dialog where you can see the generated description, mitigation, etc. From here, you can decide to either cancel, which means just closing the dialog without doing anything, reject, which means deleting the suggestion completely, or accept, at which point you will add the suggestion to your threats.

<img width="598" height="587" alt="image" src="https://github.com/user-attachments/assets/2fee8296-9e44-41b4-82a4-46d9d2a99cda" />

Once added to threats, the suggestion is removed from the suggestion section, and the threat will be added the same way it would if you created a new once from scratch.

<img width="347" height="278" alt="image" src="https://github.com/user-attachments/assets/685813cf-7c25-4180-a2a7-0762260683dc" />


## Demo videos
[Adding models](https://www.youtube.com/watch?v=L1HhZHOJ5mA)
[Save and import models](https://www.youtube.com/watch?v=t5fPVO0eWS0)
[LLM Council single element](https://www.youtube.com/watch?v=TMDPgkxnhK8)
[LLM Council full diagram](https://www.youtube.com/watch?v=jbGcYDWblZ0)
[Basic single element](https://www.youtube.com/watch?v=jMWKFKRVALw)
[Basic full diagram](https://www.youtube.com/watch?v=pfAbyHJUKpk)
[Roles and JSON prompt](https://www.youtube.com/watch?v=DMJ90Ms7TVs)



import argparse
import json
import os
from dotenv import load_dotenv
from utils.diagram import DiagramHandler
from utils.chatgpt import OpenAIHandler
from utils.local_llm.llama import LlamaHandler
from utils.output_parser import parse_threat_model_response
from utils.threat_injector import inject_threats_into_diagram_file



def handle_arguments():
    parser = argparse.ArgumentParser(
        description="Dragon-GPT is a CLI program that makes an automatic threat analysis "
        "using Chat-GPT on a given scenario produced using OWASP Threat Dragon."
    )
    parser.add_argument("filename", help="Path to the diagram (json format expected)")
    parser.add_argument(
        "--api_key", "-k", help="Pass the key as a parameter or set it in .env file"
    )
    parser.add_argument(
        "--model",
        "-m",
        default="gpt-3.5-turbo",
        help="AI Model to be used by OpenAI API (default: gpt-3.5-turbo)",
    )
    parser.add_argument(
        "--output", "-o", help="Export the response from OpenAI to a txt file"
    )
    parser.add_argument(
        "--use_local_llm",
        "-l",
        default=False,
        action="store_true",
        help="Set to true if you want to use a local LLM",
    )
    parser.add_argument(
        "--individual_components",
        "-i",
        default=False,
        action="store_true",
        help="If set, send each individual component prompt to the LLM and aggregate replies",
    )
    parser.add_argument(
        "--n_ctx",
        "-c",
        help="(Recommended when using local LLM) Number of tokens the LLM uses for context, generally high numbers (>2048) gives longer responses but takes more time.",
    )
    parser.add_argument(
        "--local_llm_backend",
        "-b",
        default="llama_cpp",
        choices=["ollama", "llama_cpp"],
        help="Backend for local LLM: 'ollama' or 'llama_cpp' (default: llama_cpp)",
    )
    parser.add_argument(
        "--local_llm_model",
        default="ollama:llama3.3:70b",
        help="Model name for local LLM backend (default: ollama:llama3.3:70b)",
    )
    parser.add_argument(
        "--local_llm_base_url",
        default="http://localhost:11434",
        help="Base URL for Ollama backend (default: http://localhost:11434)",
    )
    args = parser.parse_args()
    return args


if __name__ == "__main__":
    args = handle_arguments()
    diagram = DiagramHandler(args.filename)

    # Prepare components for individual-component mode, otherwise build the large scenario sentence
    if args.individual_components:
        diagram.read_data()
        diagram.sort_components()
        diagram.add_flow_to_the_components()
        # We will not create the big scenario sentence in this mode; instead we'll iterate individual prompts
    else:
        sentence = diagram.make_sentence()
        print("\n" + sentence + "\n")

    response = ""
    combined_response = ""
    if args.use_local_llm:
        local_llm = LlamaHandler(
            n_ctx=args.n_ctx,
            backend=args.local_llm_backend,
            model=args.local_llm_model,
            base_url=args.local_llm_base_url,
        )

        if args.individual_components:
            sentences = diagram.make_individual_component_sentences()
            for s in sentences:
                print("\nIndividual prompt:\n" + s + "\n")
                reply = local_llm.send_llm_request(s)
                print(reply)
                combined_response += "\n" + reply

                # For each individual reply, build the array instruction and send it to the LLM
                array_prompt = diagram.make_array_of_threats_from_response(reply)
                print("\n" + array_prompt + "\n")
                array_response = local_llm.send_llm_request(array_prompt)
                if array_response is None:
                    print("Error on local LLM communication for array prompt")
                    continue

                # Parse threats and inject immediately for this component
                threats = parse_threat_model_response(array_response)
                if threats:
                    print(json.dumps(threats, indent=2, ensure_ascii=False))
                    inject_threats_into_diagram_file(args.filename, threats)

            # Append any preventive measures present on flows (same as original behavior)
            for comp in diagram.components:
                if comp["type"] == DiagramHandler.flow_type:
                    for flow in comp["flow"]:
                        if "preventive_measures" in flow:
                            combined_response += f"\nPreventive measures for {flow['name']}: {flow['preventive_measures']}"
        else:
            response = local_llm.send_llm_request(sentence)
            print(response)

            sentence = diagram.make_array_of_threats_from_response(response)
            print("\n" + sentence + "\n")

            response = local_llm.send_llm_request(sentence)
    else:
        load_dotenv()
        openai_key = os.getenv("OPENAI_KEY")
        if openai_key == "":
            if args.api_key:
                openai_key = args.api_key
            else:
                print(
                    "OpenAI KEY needs to be informed. You can get yours from this link: "
                )
                print("https://platform.openai.com/account/api-keys")
                exit()
        chatgpt = OpenAIHandler(openai_key, args.model)

        if args.individual_components:
            sentences = diagram.make_individual_component_sentences()
            for s in sentences:
                print("\nIndividual prompt:\n" + s + "\n")
                reply = chatgpt.send_llm_request(s)
                print(reply)
                combined_response += "\n" + reply

                # For each individual reply, build the array instruction and send it to the LLM
                array_prompt = diagram.make_array_of_threats_from_response(reply)
                print("\n" + array_prompt + "\n")
                array_response = chatgpt.send_llm_request(array_prompt)
                if array_response is None:
                    print("Error on OpenAI communication for array prompt")
                    continue

                # Parse threats and inject immediately for this component
                threats = parse_threat_model_response(array_response)
                if threats:
                    print(json.dumps(threats, indent=2, ensure_ascii=False))
                    inject_threats_into_diagram_file(args.filename, threats)

            # Append any preventive measures present on flows (same as original behavior)
            for comp in diagram.components:
                if comp["type"] == DiagramHandler.flow_type:
                    for flow in comp["flow"]:
                        if "preventive_measures" in flow:
                            combined_response += f"\nPreventive measures for {flow['name']}: {flow['preventive_measures']}"
        else:
            response = chatgpt.send_llm_request(sentence)
            if response is None:
                print("Error on OpenAI communication")
                exit()

            for comp in diagram.components:
                if comp["type"] == DiagramHandler.flow_type:
                    for flow in comp["flow"]:
                        if "preventive_measures" in flow:
                            response += f"\nPreventive measures for {flow['name']}: {flow['preventive_measures']}"

            sentence = diagram.make_array_of_threats_from_response(response)
            print("\n" + sentence + "\n")

            response = chatgpt.send_llm_request(sentence)

    if args.individual_components:
        print("\nCombined replies from individual component analysis:")
        print(combined_response)
        print("\nFinished injecting threats per individual component.")
    else:
        print("\nThreats:")
        threats = parse_threat_model_response(response)

        print(json.dumps(threats, indent=2, ensure_ascii=False))
        
        print("Injecting threats into diagram file...")
        
        inject_threats_into_diagram_file(args.filename, threats)
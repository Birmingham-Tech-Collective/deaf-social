"""Cognito authentication for the cinema bot service account.

Uses ADMIN_USER_PASSWORD_AUTH via boto3, which requires:
  - AWS credentials with cognito-idp:AdminInitiateAuth permission (provided via GitHub OIDC)
  - A Cognito app client with ALLOW_ADMIN_USER_PASSWORD_AUTH in its explicit_auth_flows
    (see infra/envs/dev/cognito_bot.tf)
  - A pre-created bot user in the user pool (see setup instructions in the workflow README)
"""
from __future__ import annotations

import logging
import os

import boto3

logger = logging.getLogger(__name__)


def get_access_token() -> str:
    """Authenticate the cinema bot and return a Cognito JWT access token."""
    client = boto3.client(
        "cognito-idp",
        region_name=os.environ.get("AWS_REGION", "eu-west-2"),
    )
    resp = client.admin_initiate_auth(
        UserPoolId=os.environ["COGNITO_USER_POOL_ID"],
        ClientId=os.environ["COGNITO_BOT_CLIENT_ID"],
        AuthFlow="ADMIN_USER_PASSWORD_AUTH",
        AuthParameters={
            "USERNAME": os.environ["COGNITO_BOT_EMAIL"],
            "PASSWORD": os.environ["COGNITO_BOT_PASSWORD"],
        },
    )
    token: str = resp["AuthenticationResult"]["AccessToken"]
    logger.info("Obtained Cognito access token for cinema bot")
    return token

import express from 'express';
import * as multipart from 'parse-multipart-data';
import { Input } from '@/types/multipart';
import { LOG_ERROR } from '@/logger';
import { parse } from 'lossless-json';

async function multipartv2Middleware(request: express.Request, response: express.Response, next: express.NextFunction): Promise<void> {
    if (request.headers['content-type']?.startsWith('multipart/vnd')) {
        const boundary = multipart.getBoundary(request.headers['content-type']);
        const parts: Input[] = multipart.parse(request.body, boundary);
        const toyboxInput: Input | undefined = parts.find(({ name }) => name === 'toybox');
        const screenshotArgsInput: Input | undefined = parts.find(({ name }) => name === 'screenshotInfo');
        const screenshotInput: Input | undefined = parts.find(({ name }) => name === 'screenshot');

        if (!toyboxInput || !screenshotArgsInput || !screenshotInput) {
            LOG_ERROR('Toybox upload parameters missing file or arguments');
            response.status(400).send();

            return;
        }

        request.body = {
            losslessArgs: parse(toyboxInput.data.toString()),
            args: JSON.parse(toyboxInput.data.toString()),
        };

        request.screenshotArgs = JSON.parse(screenshotArgsInput.data.toString());

        request.screenshot = screenshotInput.data;
    }

    return next();
}

export default multipartv2Middleware;

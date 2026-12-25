import httpStatus from 'http-status';
import type { Request } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import {
    getActiveBusinessMemberId,
    getAuthenticatedUserId,
} from '../../utils/requestContext';
import { CategoryService } from './category.service';
import {
    categoryBusinessIdSchema,
    categoryIdSchema,
    categoryListQuerySchema,
} from './category.validation';

const businessIdFrom = (req: Request) => categoryBusinessIdSchema.parse(req.params.businessId);

const categoryIdFrom = (req: Request) => categoryIdSchema.parse(req.params.categoryId);

const createCategory = catchAsync(async (req, res) => {
    const category = await CategoryService.createCategory(
        businessIdFrom(req),
        req.body,
        getAuthenticatedUserId(res),
        getActiveBusinessMemberId(res),
    );

    send(res, {
        status: httpStatus.CREATED,
        message: 'Category Created successfully',
        data: category,
    });
});

const listCategories = catchAsync(async (req, res) => {
    const query = categoryListQuerySchema.parse(req.query);
    const categories = await CategoryService.listCategories(businessIdFrom(req), query);

    send(res, {
        message: 'Categories Retrieved successfully',
        data: categories,
    });
});

const getCategory = catchAsync(async (req, res) => {
    const category = await CategoryService.getCategory(
        businessIdFrom(req),
        categoryIdFrom(req),
    );

    send(res, {
        message: 'Category Retrieved successfully',
        data: category,
    });
});

const updateCategory = catchAsync(async (req, res) => {
    const category = await CategoryService.updateCategory(
        businessIdFrom(req),
        categoryIdFrom(req),
        req.body,
        getAuthenticatedUserId(res),
        getActiveBusinessMemberId(res),
    );

    send(res, {
        message: 'Category Updated successfully',
        data: category,
    });
});

const deleteCategory = catchAsync(async (req, res) => {
    const category = await CategoryService.deleteCategory(
        businessIdFrom(req),
        categoryIdFrom(req),
        getAuthenticatedUserId(res),
        getActiveBusinessMemberId(res),
    );

    send(res, {
        message: 'Category Deleted successfully',
        data: category,
    });
});

export const CategoryController = {
    createCategory,
    listCategories,
    getCategory,
    updateCategory,
    deleteCategory,
};
